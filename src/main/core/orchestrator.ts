import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_OVERLAY_SETTINGS,
  DEFAULT_SETTINGS,
  type AppMode,
  type ChampSelectMember,
  type ChampSelectState,
  type ClientCommand,
  type CoachInsight,
  type ConnectionStatus,
  type DraftSimResult,
  type LcuPushStatus,
  type LiveChatMessage,
  type LiveGameState,
  type LiveOverlayTelemetry,
  type RiotProfileState,
  type Role,
  type RuneBuildPreset,
  type RuneBuildState,
  type TierListEntry,
  type TierListState,
  type UserSettings,
  type VerdantSnapshot,
} from '../../shared/types';
import { IPC_CHANNELS, type CommandResult } from '../../shared/ipc';
import { CHAMPION_META_DB } from '../../shared/champions';
import { DataDragonService } from '../services/ddragon';
import { LcuClientService, type LcuChampSelectSession } from '../services/lcuClient';
import { LiveClientService } from '../services/liveClient';
import { TabKeyWatcher } from '../services/tabKeyWatcher';
import { emptyProfileState, RiotProfileService } from '../services/riotProfile';
import {
  computeChampSelectVotes,
  type GeminiVoteAdjustment,
} from '../engine/champSelectVoter';
import { generateThreeRuneBuildPresets } from '../engine/runeAndBuildPresets';
import { solveDynamicLiveBuild } from '../engine/buildSolver';
import {
  emptyOverlayTelemetry,
  OverlayTelemetryTracker,
} from '../engine/overlayTelemetry';
import { GeminiCoachService } from '../engine/geminiCoach';
import { MobileBridgeServer } from '../server/mobileBridge';

export type EmitFn = (channel: string, payload: unknown) => void;

function mapLcuPositionToRole(pos: string | undefined): Role {
  const upper = (pos ?? '').toUpperCase();
  if (upper === 'TOP') return 'TOP';
  if (upper === 'JUNGLE') return 'JUNGLE';
  if (upper === 'MIDDLE' || upper === 'MID') return 'MIDDLE';
  if (upper === 'BOTTOM' || upper === 'BOT' || upper === 'ADC') return 'BOTTOM';
  if (upper === 'UTILITY' || upper === 'SUPPORT' || upper === 'SUP') return 'UTILITY';
  return 'TOP';
}

function defaultPushStatus(): LcuPushStatus {
  return {
    runePageStatus: 'idle',
    runePageId: null,
    runePageName: null,
    runePageMessage: 'Waiting for champion selection',
    runePageUpdatedAt: null,
    summonersStatus: 'idle',
    summonersMessage: 'Waiting for champion selection',
    summonersUpdatedAt: null,
    itemSetStatus: 'idle',
    itemSetMessage: 'Waiting for champion selection',
    itemSetUpdatedAt: null,
  };
}

export class VerdantOrchestrator {
  private readonly userDataPath: string;
  private readonly settingsPath: string;
  private readonly appVersion: string;
  private readonly hardwareAccelerationActive: boolean;
  private readonly emitToRenderer: EmitFn;
  private readonly onToggleOverlay: () => boolean;
  private readonly onSyncOverlayWindow: (shouldShow: boolean, editMode: boolean) => void;
  private readonly onWindowControl: (action: 'minimize' | 'maximize' | 'close') => void;
  private readonly onRestartApp: () => void;

  private readonly ddragon: DataDragonService;
  private readonly lcu: LcuClientService;
  private readonly liveClient: LiveClientService;
  private readonly tabWatcher: TabKeyWatcher;
  private readonly overlayTracker: OverlayTelemetryTracker;
  private readonly gemini: GeminiCoachService;
  private readonly riotProfile: RiotProfileService;
  private readonly mobileBridge: MobileBridgeServer;

  private settings: UserSettings;
  private overlayMode = false;
  private overlayEditMode = false;

  private champSelectState: ChampSelectState | null = null;
  private runeBuildState: RuneBuildState | null = null;
  private liveGameState: LiveGameState | null = null;
  private overlayTelemetry: LiveOverlayTelemetry = emptyOverlayTelemetry(false, false);
  private coachInsight: CoachInsight | null = null;
  private liveChatMessages: LiveChatMessage[] = [];
  private profileState: RiotProfileState = emptyProfileState();

  private tierListCache = new Map<string, TierListState>();
  private lastHashes = new Map<string, string>();

  // Session tracking
  private geminiDraftAdjustments = new Map<string, GeminiVoteAdjustment>();
  private lastDraftGeminiKey = '';
  private lastLiveEnemyKills = 0;
  private lastLiveRecallPrompted = false;
  private lastLiveChatMinute = -1;
  private liveChatMinuteInFlight = false;
  private lastAutoPushedKey = '';
  private activeChampSelectSessionId = '';
  private inChampSelect = false;
  private lcuAutoSynced = false;

  // Timers
  private lcuDiscoveryTimer: NodeJS.Timeout | null = null;
  private champSelectTimer: NodeJS.Timeout | null = null;
  private liveGameTimer: NodeJS.Timeout | null = null;
  private tickingLcu = false;
  private tickingLive = false;

  constructor(params: {
    userDataPath: string;
    staticDir: string;
    appVersion: string;
    hardwareAccelerationActive: boolean;
    emitToRenderer: EmitFn;
    onToggleOverlay: () => boolean;
    onSyncOverlayWindow: (shouldShow: boolean, editMode: boolean) => void;
    onWindowControl: (action: 'minimize' | 'maximize' | 'close') => void;
    onRestartApp: () => void;
  }) {
    this.userDataPath = params.userDataPath;
    this.settingsPath = path.join(this.userDataPath, 'settings.json');
    this.appVersion = params.appVersion;
    this.hardwareAccelerationActive = params.hardwareAccelerationActive;
    this.emitToRenderer = params.emitToRenderer;
    this.onToggleOverlay = params.onToggleOverlay;
    this.onSyncOverlayWindow = params.onSyncOverlayWindow;
    this.onWindowControl = params.onWindowControl;
    this.onRestartApp = params.onRestartApp;

    this.settings = this.loadSettings();
    const envPort = Number(process.env.VERDANT_MOBILE_PORT);
    if (Number.isFinite(envPort) && envPort > 1024 && envPort < 65535) {
      this.settings.mobilePort = envPort;
    }

    this.ddragon = new DataDragonService(this.userDataPath);
    this.lcu = new LcuClientService(this.userDataPath);
    this.liveClient = new LiveClientService();
    this.overlayTracker = new OverlayTelemetryTracker();
    this.tabWatcher = new TabKeyWatcher((held) => {
      this.overlayTelemetry = {
        ...this.overlayTelemetry,
        tabHeld: held,
      };
      this.emitIfDiff(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, this.overlayTelemetry);
    });
    this.gemini = new GeminiCoachService(
      this.settings.geminiApiKey,
      this.settings.geminiModelPreference
    );
    this.riotProfile = new RiotProfileService(this.lcu, this.ddragon, this.settings.riotApiKey);

    this.mobileBridge = new MobileBridgeServer({
      port: this.settings.mobilePort,
      staticDir: params.staticDir,
      getSnapshot: () => this.getSnapshot(),
      onCommand: (cmd) => this.handleCommand(cmd),
      onClientCountChange: () => this.emitStatusIfChanged(),
    });
  }

  private loadSettings(): UserSettings {
    if (!fs.existsSync(this.settingsPath)) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.settingsPath, 'utf8')) as Partial<UserSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        overlay: {
          ...DEFAULT_OVERLAY_SETTINGS,
          ...(parsed.overlay ?? {}),
          positions: {
            ...DEFAULT_OVERLAY_SETTINGS.positions,
            ...(parsed.overlay?.positions ?? {}),
          },
        },
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private saveSettings(): void {
    try {
      fs.mkdirSync(path.dirname(this.settingsPath), { recursive: true });
      fs.writeFileSync(this.settingsPath, JSON.stringify(this.settings, null, 2), 'utf8');
    } catch {
      // Non-fatal
    }
  }

  public async start(): Promise<void> {
    await this.mobileBridge.start();
    this.emitStatusIfChanged();

    void this.ddragon.initialize().then(() => {
      this.emitStatusIfChanged();
      // If user saved a Riot ID and Riot API is configured, hydrate profile on startup
      if (!this.profileState.account && this.settings.savedRiotAccount && this.riotProfile.isRiotApiConfigured()) {
        const { gameName, tagLine, region } = this.settings.savedRiotAccount;
        void this.searchRiotProfile(gameName, tagLine, region);
      }
    });

    void this.lcu.discoverCredentials().then((creds) => {
      this.emitStatusIfChanged();
      if (creds && !this.lcuAutoSynced) {
        this.lcuAutoSynced = true;
        void this.syncProfileFromLcu();
      }
    });

    // LCU Discovery heartbeat (every 4s when disconnected)
    this.lcuDiscoveryTimer = setInterval(() => {
      if (!this.lcu.isConnected()) {
        this.lcuAutoSynced = false;
        void this.lcu.discoverCredentials().then((creds) => {
          this.emitStatusIfChanged();
          if (creds && !this.lcuAutoSynced) {
            this.lcuAutoSynced = true;
            void this.syncProfileFromLcu();
          }
        });
      }
    }, 4000);

    // LCU Champ Select poller (every 1s when connected)
    this.champSelectTimer = setInterval(() => {
      if (this.tickingLcu || !this.lcu.isConnected()) return;
      this.tickingLcu = true;
      void this.pollChampSelect().finally(() => {
        this.tickingLcu = false;
      });
    }, 1000);

    // Live Client Data API poller (every 1s for crisp overlay timers)
    this.liveGameTimer = setInterval(() => {
      if (this.tickingLive) return;
      this.tickingLive = true;
      void this.pollLiveGame().finally(() => {
        this.tickingLive = false;
      });
    }, 1000);

    this.tabWatcher.start();
  }

  public async stop(): Promise<void> {
    if (this.lcuDiscoveryTimer) clearInterval(this.lcuDiscoveryTimer);
    if (this.champSelectTimer) clearInterval(this.champSelectTimer);
    if (this.liveGameTimer) clearInterval(this.liveGameTimer);
    this.tabWatcher.stop();
    await this.mobileBridge.stop();
  }

  public setOverlayMode(enabled: boolean): void {
    this.overlayMode = enabled;
    this.emitStatusIfChanged();
  }

  public getStatus(): ConnectionStatus {
    const mobile = this.mobileBridge.getInfo();
    let mode: AppMode = 'idle';
    if (this.liveGameState?.active) mode = 'in-game';
    else if (this.champSelectState?.active) mode = 'champ-select';

    return {
      mode,
      appVersion: this.appVersion,
      lcuConnected: this.lcu.isConnected(),
      lcuPort: this.lcu.getPort(),
      liveGameConnected: this.liveClient.isConnected(),
      patch: this.ddragon.getPatch(),
      ddragonReady: this.ddragon.isReady(),
      geminiConfigured: this.gemini.isConfigured(),
      geminiModel: this.gemini.getModel(),
      geminiCooldownSec: this.gemini.getCooldownRemainingSec(),
      geminiLastError: this.gemini.getLastError(),
      riotApiConfigured: this.riotProfile.isRiotApiConfigured(),
      hardwareAccelerationActive: this.hardwareAccelerationActive,
      mobileServerUrl: mobile.mobileUrl,
      mobileLanIp: mobile.lanIp,
      mobilePort: mobile.port,
      mobileQrDataUrl: mobile.qrDataUrl,
      mobileClientsConnected: mobile.clientsConnected,
      overlayMode: this.overlayMode,
    };
  }

  public getSnapshot(): VerdantSnapshot {
    return {
      status: this.getStatus(),
      champSelect: this.champSelectState,
      runeBuild: this.runeBuildState,
      liveGame: this.liveGameState,
      overlayTelemetry: this.overlayTelemetry,
      coachInsight: this.coachInsight,
      liveChat: this.liveChatMessages,
      profile: this.profileState,
      settings: this.settings,
    };
  }

  private emitIfDiff(channel: string, payload: unknown): void {
    const serialized = JSON.stringify(payload);
    if (this.lastHashes.get(channel) === serialized) return;
    this.lastHashes.set(channel, serialized);
    this.emitToRenderer(channel, payload);
    this.mobileBridge.broadcast(channel, payload);
  }

  private emitStatusIfChanged(): void {
    this.emitIfDiff(IPC_CHANNELS.STATUS_UPDATE, this.getStatus());
  }

  private async syncProfileFromLcu(): Promise<void> {
    this.profileState = { ...this.profileState, loading: true, error: null };
    this.emitIfDiff(IPC_CHANNELS.PROFILE_UPDATE, this.profileState);

    const next = await this.riotProfile.fetchFromLcu();
    this.profileState = next;
    if (next.account) {
      this.settings = {
        ...this.settings,
        savedRiotAccount: {
          gameName: next.account.gameName,
          tagLine: next.account.tagLine,
          region: next.account.region,
        },
      };
      this.saveSettings();
      this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
    }
    this.emitIfDiff(IPC_CHANNELS.PROFILE_UPDATE, this.profileState);
  }

  private async searchRiotProfile(
    gameName: string,
    tagLine: string,
    region: UserSettings['savedRiotAccount'] extends infer T
      ? T extends { region: infer R }
        ? R
        : never
      : never
  ): Promise<void> {
    this.profileState = { ...this.profileState, loading: true, error: null };
    this.emitIfDiff(IPC_CHANNELS.PROFILE_UPDATE, this.profileState);

    const next = await this.riotProfile.searchByRiotId(gameName, tagLine, region);
    this.profileState = next;
    if (next.account) {
      this.settings = {
        ...this.settings,
        savedRiotAccount: {
          gameName: next.account.gameName,
          tagLine: next.account.tagLine,
          region: next.account.region,
        },
      };
      this.saveSettings();
      this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
    }
    this.emitIfDiff(IPC_CHANNELS.PROFILE_UPDATE, this.profileState);
  }

  private async pollChampSelect(): Promise<void> {
    const session = await this.lcu.getChampSelectSession();
    if (!session) {
      if (this.inChampSelect) {
        this.inChampSelect = false;
        this.champSelectState = null;
        this.geminiDraftAdjustments.clear();
        this.lastDraftGeminiKey = '';
        this.lastAutoPushedKey = '';
        this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, null);
        this.emitStatusIfChanged();
      }
      return;
    }

    if (!this.inChampSelect) {
      this.inChampSelect = true;
      this.activeChampSelectSessionId = `cs-${Date.now()}`;
      void this.lcu.cleanupStaleManagedPages(this.activeChampSelectSessionId);
    }

    await this.processChampSelectSession(session);
  }

  private async processChampSelectSession(session: LcuChampSelectSession): Promise<void> {
    const flatActions = (session.actions ?? []).flat();

    const locked = new Map<number, boolean>();
    const hoveredChamp = new Map<number, number>();
    let activePickActionId: number | null = null;
    let activeBanActionId: number | null = null;
    let isMyTurnToPick = false;
    let isMyTurnToBan = false;

    for (const act of flatActions) {
      if (act.type === 'pick') {
        if (act.championId > 0) hoveredChamp.set(act.actorCellId, act.championId);
        if (act.completed) locked.set(act.actorCellId, true);
        if (act.actorCellId === session.localPlayerCellId && !act.completed) {
          activePickActionId = act.id;
          if (act.isInProgress) isMyTurnToPick = true;
        }
      } else if (act.type === 'ban') {
        if (act.actorCellId === session.localPlayerCellId && !act.completed) {
          activeBanActionId = act.id;
          if (act.isInProgress) isMyTurnToBan = true;
        }
      }
    }

    const mapMembers = (
      list: LcuChampSelectSession['myTeam'],
      isMyTeam: boolean
    ): ChampSelectMember[] =>
      (list ?? []).map((p) => {
        const champId = p.championId || hoveredChamp.get(p.cellId) || p.championPickIntent || 0;
        const dd = champId > 0 ? this.ddragon.getChampionById(champId) : null;
        return {
          cellId: p.cellId,
          championId: champId,
          championName: dd?.name ?? (champId > 0 ? `Champ #${champId}` : ''),
          championKey: dd?.key ?? '',
          assignedPosition: mapLcuPositionToRole(p.assignedPosition),
          isLockedIn: Boolean(
            locked.get(p.cellId) ||
              (p.championId > 0 &&
                !flatActions.some(
                  (a) => a.actorCellId === p.cellId && a.type === 'pick' && !a.completed
                ))
          ),
          isLocalPlayer: isMyTeam && p.cellId === session.localPlayerCellId,
          spell1Id: p.spell1Id,
          spell2Id: p.spell2Id,
        };
      });

    const myTeam = mapMembers(session.myTeam, true);
    const theirTeam = mapMembers(session.theirTeam, false);

    const localMember = myTeam.find((m) => m.isLocalPlayer);
    const localRole: Role = localMember?.assignedPosition ?? 'TOP';
    const localChampionId = localMember?.championId ?? 0;
    const localChampionName = localMember?.championName ?? '';
    const localChampionKey = localMember?.championKey ?? '';
    const localLockedIn = localMember?.isLockedIn ?? false;

    const myTeamBans = (session.bans?.myTeamBans ?? []).filter((id) => id > 0);
    const theirTeamBans = (session.bans?.theirTeamBans ?? []).filter((id) => id > 0);
    for (const act of flatActions) {
      if (act.type === 'ban' && act.completed && act.championId > 0) {
        if (!myTeamBans.includes(act.championId) && !theirTeamBans.includes(act.championId)) {
          theirTeamBans.push(act.championId);
        }
      }
    }

    const bannedSet = new Set<number>([...myTeamBans, ...theirTeamBans]);
    const phase = session.timer?.phase ?? 'BAN_PICK';
    const timeLeftSec = Math.max(
      0,
      Math.round((session.timer?.adjustedTimeLeftInPhase ?? 0) / 1000)
    );

    const { votes, banRecommendations, compSummary } = computeChampSelectVotes({
      localRole,
      localChampionId,
      myTeam,
      theirTeam,
      bannedIds: bannedSet,
      ddragon: this.ddragon,
      geminiAdjustments: this.geminiDraftAdjustments,
    });

    const nextState: ChampSelectState = {
      active: true,
      phase,
      timeLeftInPhaseSec: timeLeftSec,
      localCellId: session.localPlayerCellId,
      localRole,
      localChampionId,
      localChampionName,
      localChampionKey,
      localLockedIn,
      activePickActionId,
      activeBanActionId,
      isMyTurnToPick,
      isMyTurnToBan,
      myTeam,
      theirTeam,
      bans: {
        myTeamBans,
        theirTeamBans,
        myTeamBanNames: myTeamBans.map((id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`),
        theirTeamBanNames: theirTeamBans.map(
          (id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`
        ),
      },
      votes,
      banRecommendations,
      compSummary,
    };

    this.champSelectState = nextState;
    this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, nextState);
    this.emitStatusIfChanged();

    if (localChampionId > 0) {
      await this.syncRuneBuildPresetsForChampion({
        championId: localChampionId,
        championName: localChampionName,
        championKey: localChampionKey,
        role: localRole,
        compSummary,
        shouldAutoPush: localLockedIn || phase === 'FINALIZATION',
      });
    }

    const draftEventKey = `${localRole}:${localChampionId}:${localLockedIn}:${phase}:${theirTeam.filter((e) => e.championId > 0).length}`;
    if (
      this.settings.geminiEnabled &&
      this.gemini.isConfigured() &&
      draftEventKey !== this.lastDraftGeminiKey
    ) {
      this.lastDraftGeminiKey = draftEventKey;
      void this.triggerGeminiChampSelect(nextState, false);
    } else if (!this.coachInsight || this.coachInsight.trigger !== 'champ-select') {
      this.coachInsight = this.gemini.buildDeterministicChampSelectInsight(nextState);
      this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, this.coachInsight);
    }
  }

  private async syncRuneBuildPresetsForChampion(params: {
    championId: number;
    championName: string;
    championKey: string;
    role: Role;
    compSummary?: ChampSelectState['compSummary'];
    shouldAutoPush: boolean;
  }): Promise<void> {
    const { championId, championName, championKey, role, compSummary, shouldAutoPush } = params;
    const champChanged =
      !this.runeBuildState ||
      this.runeBuildState.championId !== championId ||
      this.runeBuildState.role !== role;

    const presets = generateThreeRuneBuildPresets({
      championId,
      championName,
      championKey,
      role,
      preferredFlashSlot: this.settings.preferredFlashSlot,
      compSummary,
      ddragon: this.ddragon,
    });

    const activePresetIndex: 0 | 1 | 2 = champChanged
      ? 0
      : this.runeBuildState!.activePresetIndex;
    const manualPresetOverride = champChanged
      ? false
      : this.runeBuildState!.manualPresetOverride;
    const manualSummonerOverride = champChanged
      ? null
      : this.runeBuildState!.manualSummonerOverride;

    const activePreset = presets[activePresetIndex];
    const activeSummoners = manualSummonerOverride
      ? {
          spell1: this.ddragon.getSummonerSpell(manualSummonerOverride.spell1Id),
          spell2: this.ddragon.getSummonerSpell(manualSummonerOverride.spell2Id),
        }
      : {
          spell1: activePreset.summoners.spell1,
          spell2: activePreset.summoners.spell2,
        };

    const prevPushStatus = champChanged
      ? defaultPushStatus()
      : this.runeBuildState!.pushStatus;

    this.runeBuildState = {
      championId,
      championKey,
      championName,
      role,
      presets,
      activePresetIndex,
      manualPresetOverride,
      manualSummonerOverride,
      activeSummoners,
      pushStatus: prevPushStatus,
    };

    this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);

    const autoPushKey = `${championId}:${activePresetIndex}:${activeSummoners.spell1.id}:${activeSummoners.spell2.id}`;
    if (shouldAutoPush && this.lastAutoPushedKey !== autoPushKey) {
      this.lastAutoPushedKey = autoPushKey;
      await this.executeLcuPush(activePreset, activeSummoners.spell1.id, activeSummoners.spell2.id);
    }
  }

  private async executeLcuPush(
    preset: RuneBuildPreset,
    spell1Id: number,
    spell2Id: number
  ): Promise<void> {
    if (!this.runeBuildState) return;
    const updatedStatus: LcuPushStatus = { ...this.runeBuildState.pushStatus };

    if (this.settings.autoPushRunes) {
      const runeRes = await this.lcu.pushRunePage(preset);
      Object.assign(updatedStatus, runeRes);
    }
    if (this.settings.autoPushSummoners) {
      const summRes = await this.lcu.pushSummonerSpells(spell1Id, spell2Id);
      Object.assign(updatedStatus, summRes);
    }
    if (this.settings.autoPushItemSet) {
      const itemRes = await this.lcu.pushItemSet(preset);
      Object.assign(updatedStatus, itemRes);
    }

    this.runeBuildState = {
      ...this.runeBuildState,
      pushStatus: updatedStatus,
    };
    this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);
  }

  private async pollLiveGame(): Promise<void> {
    const raw = await this.liveClient.pollAllGameData();
    if (!raw) {
      if (this.liveGameState) {
        this.liveGameState = null;
        this.lastLiveEnemyKills = 0;
        this.lastLiveRecallPrompted = false;
        this.lastLiveChatMinute = -1;
        this.liveChatMessages = [];
        this.overlayTracker.reset();
        this.overlayTelemetry = emptyOverlayTelemetry(this.tabWatcher.isHeld(), this.overlayEditMode);
        this.onSyncOverlayWindow(false, this.overlayEditMode);
        this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, null);
        this.emitIfDiff(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, this.overlayTelemetry);
        this.emitIfDiff(IPC_CHANNELS.LIVE_CHAT_UPDATE, []);
        this.emitStatusIfChanged();
      }
      return;
    }

    await this.processLiveGameData(raw);
  }

  private async processLiveGameData(
    raw: Awaited<ReturnType<LiveClientService['pollAllGameData']>>
  ): Promise<void> {
    if (!raw) return;

    const selfPlayer =
      raw.allPlayers.find(
        (p) =>
          (raw.activePlayer.riotId && p.riotId === raw.activePlayer.riotId) ||
          p.summonerName === raw.activePlayer.summonerName
      ) ?? raw.allPlayers[0];

    if (
      selfPlayer &&
      (!this.runeBuildState ||
        this.runeBuildState.championName.toLowerCase() !== selfPlayer.championName.toLowerCase())
    ) {
      const champInfo = this.ddragon.getChampionByName(selfPlayer.championName);
      const role = mapLcuPositionToRole(selfPlayer.position);
      const presets = generateThreeRuneBuildPresets({
        championId: champInfo?.id ?? 0,
        championName: champInfo?.name ?? selfPlayer.championName,
        championKey: champInfo?.key ?? selfPlayer.championName.replace(/[^a-zA-Z0-9]/g, ''),
        role,
        preferredFlashSlot: this.settings.preferredFlashSlot,
        ddragon: this.ddragon,
      });
      this.runeBuildState = {
        championId: presets[0].championId,
        championKey: presets[0].championKey,
        championName: presets[0].championName,
        role,
        presets,
        activePresetIndex: 0,
        manualPresetOverride: false,
        manualSummonerOverride: null,
        activeSummoners: {
          spell1: presets[0].summoners.spell1,
          spell2: presets[0].summoners.spell2,
        },
        pushStatus: defaultPushStatus(),
      };
      this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);
    }

    const activePreset =
      this.runeBuildState?.presets[this.runeBuildState.activePresetIndex] ?? null;
    const solved = solveDynamicLiveBuild({
      raw,
      baselineBuild: activePreset?.genericBuild ?? null,
      ddragon: this.ddragon,
    });

    this.liveGameState = solved;
    this.overlayTelemetry = this.overlayTracker.compute({
      raw,
      ddragon: this.ddragon,
      tabHeld: this.tabWatcher.isHeld(),
      editMode: this.overlayEditMode,
    });
    this.onSyncOverlayWindow(this.settings.overlay.enabled, this.overlayEditMode);
    this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, solved);
    this.emitIfDiff(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, this.overlayTelemetry);
    this.emitStatusIfChanged();

    const enemyTotalKills = solved.enemyTeam.reduce((sum, e) => sum + e.kills, 0);
    const enemySpiked =
      this.lastLiveEnemyKills > 0 && enemyTotalKills >= this.lastLiveEnemyKills + 3;
    const recallReady = solved.activePlayer.currentGold >= 800 && !this.lastLiveRecallPrompted;

    if (solved.activePlayer.currentGold < 500) {
      this.lastLiveRecallPrompted = false;
    }

    if (enemySpiked) {
      this.lastLiveEnemyKills = enemyTotalKills;
    } else if (this.lastLiveEnemyKills === 0) {
      this.lastLiveEnemyKills = enemyTotalKills;
    }

    if (this.settings.geminiEnabled && this.gemini.isConfigured() && (enemySpiked || recallReady)) {
      if (recallReady) this.lastLiveRecallPrompted = true;
      const trigger = enemySpiked ? 'enemy-spike' : 'recall';
      void this.gemini
        .coachLiveGame(solved, this.ddragon.getPatch(), trigger, false)
        .then((insight) => {
          if (insight) {
            this.coachInsight = insight;
            this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, insight);
            this.emitStatusIfChanged();
          }
        });
    } else if (!this.coachInsight || this.coachInsight.source === 'deterministic') {
      this.coachInsight = this.gemini.buildDeterministicLiveInsight(solved);
      this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, this.coachInsight);
    }

    // 1-minute live chatbot check-in (fires once per game minute)
    const currentMinute = Math.floor(solved.gameTimeSec / 60);
    if (
      currentMinute >= 1 &&
      currentMinute > this.lastLiveChatMinute &&
      !this.liveChatMinuteInFlight
    ) {
      this.lastLiveChatMinute = currentMinute;
      this.liveChatMinuteInFlight = true;
      void this.gemini
        .generateLiveMinuteUpdate(solved, this.ddragon.getPatch())
        .then((msg) => {
          this.liveChatMessages = [...this.liveChatMessages.slice(-29), msg];
          this.emitIfDiff(IPC_CHANNELS.LIVE_CHAT_UPDATE, this.liveChatMessages);
        })
        .finally(() => {
          this.liveChatMinuteInFlight = false;
        });
    }
  }

  private async triggerGeminiChampSelect(state: ChampSelectState, force: boolean): Promise<void> {
    const res = await this.gemini.refineChampSelect(state, this.ddragon.getPatch(), force);
    if (!res) {
      this.emitStatusIfChanged();
      return;
    }
    this.geminiDraftAdjustments = res.adjustments;
    this.coachInsight = res.insight;
    this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, res.insight);

    if (this.champSelectState) {
      const bannedSet = new Set([
        ...this.champSelectState.bans.myTeamBans,
        ...this.champSelectState.bans.theirTeamBans,
      ]);
      const { votes, banRecommendations, compSummary } = computeChampSelectVotes({
        localRole: this.champSelectState.localRole,
        localChampionId: this.champSelectState.localChampionId,
        myTeam: this.champSelectState.myTeam,
        theirTeam: this.champSelectState.theirTeam,
        bannedIds: bannedSet,
        ddragon: this.ddragon,
        geminiAdjustments: this.geminiDraftAdjustments,
      });
      this.champSelectState = {
        ...this.champSelectState,
        votes,
        banRecommendations,
        compSummary,
      };
      this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, this.champSelectState);
    }
    this.emitStatusIfChanged();
  }

  private buildBaselineTierList(role: Role, elo: string): TierListState {
    const patch = this.ddragon.getPatch();
    const roleChamps = CHAMPION_META_DB.filter((c) => c.roles.includes(role));
    const tiers: TierListEntry['tier'][] = ['S+', 'S+', 'S', 'S', 'S', 'A', 'A', 'A', 'B', 'B', 'C'];
    const entries: TierListEntry[] = roleChamps.slice(0, 15).map((c, i) => ({
      championId: c.id,
      championKey: c.key,
      championName: c.name,
      role,
      tier: tiers[Math.min(i, tiers.length - 1)],
      winRate: Math.round((52.4 - i * 0.35) * 10) / 10,
      pickRate: Math.round((9.2 - i * 0.4) * 10) / 10,
      banRate: Math.round((11.5 - i * 0.6) * 10) / 10,
      trend: i < 3 ? 'up' : i > 9 ? 'down' : 'stable',
      counters: c.strugglesAgainst.slice(0, 3),
      summary:
        c.antiTank >= 2
          ? 'High frontline shred and skirmish agency.'
          : c.hardCc >= 2
          ? 'Reliable teamfight lockdown and engage.'
          : 'Consistent lane priority and scaling.',
    }));

    return {
      patch,
      role,
      elo,
      source: 'baseline',
      loading: false,
      error: null,
      entries,
      sources: [],
      updatedAt: Date.now(),
    };
  }

  public async handleCommand(command: ClientCommand): Promise<CommandResult> {
    try {
      switch (command.type) {
        case 'select-rune-preset': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const preset = this.runeBuildState.presets[command.index];
          if (!preset) return { ok: false, error: 'Invalid preset index' };

          const nextSumms = this.runeBuildState.manualSummonerOverride
            ? {
                spell1: this.ddragon.getSummonerSpell(
                  this.runeBuildState.manualSummonerOverride.spell1Id
                ),
                spell2: this.ddragon.getSummonerSpell(
                  this.runeBuildState.manualSummonerOverride.spell2Id
                ),
              }
            : {
                spell1: preset.summoners.spell1,
                spell2: preset.summoners.spell2,
              };

          this.runeBuildState = {
            ...this.runeBuildState,
            activePresetIndex: command.index,
            manualPresetOverride: true,
            activeSummoners: nextSumms,
          };
          this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);

          await this.executeLcuPush(preset, nextSumms.spell1.id, nextSumms.spell2.id);
          return { ok: true };
        }

        case 'swap-summoners': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const { spell1, spell2 } = this.runeBuildState.activeSummoners;
          this.runeBuildState = {
            ...this.runeBuildState,
            manualSummonerOverride: { spell1Id: spell2.id, spell2Id: spell1.id },
            activeSummoners: { spell1: spell2, spell2: spell1 },
          };
          this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);

          const activePreset = this.runeBuildState.presets[this.runeBuildState.activePresetIndex];
          await this.executeLcuPush(activePreset, spell2.id, spell1.id);
          return { ok: true };
        }

        case 'set-summoners': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const spell1 = this.ddragon.getSummonerSpell(command.spell1Id);
          const spell2 = this.ddragon.getSummonerSpell(command.spell2Id);
          this.runeBuildState = {
            ...this.runeBuildState,
            manualSummonerOverride: { spell1Id: spell1.id, spell2Id: spell2.id },
            activeSummoners: { spell1, spell2 },
          };
          this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);

          const activePreset = this.runeBuildState.presets[this.runeBuildState.activePresetIndex];
          await this.executeLcuPush(activePreset, spell1.id, spell2.id);
          return { ok: true };
        }

        case 'reset-overrides': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const defaultPreset = this.runeBuildState.presets[0];
          this.runeBuildState = {
            ...this.runeBuildState,
            activePresetIndex: 0,
            manualPresetOverride: false,
            manualSummonerOverride: null,
            activeSummoners: {
              spell1: defaultPreset.summoners.spell1,
              spell2: defaultPreset.summoners.spell2,
            },
          };
          this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);
          await this.executeLcuPush(
            defaultPreset,
            defaultPreset.summoners.spell1.id,
            defaultPreset.summoners.spell2.id
          );
          return { ok: true };
        }

        case 'push-now': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const preset = this.runeBuildState.presets[this.runeBuildState.activePresetIndex];
          const { spell1, spell2 } = this.runeBuildState.activeSummoners;
          await this.executeLcuPush(preset, spell1.id, spell2.id);
          return { ok: true };
        }

        case 'champ-select-action': {
          if (!this.champSelectState?.active) {
            return { ok: false, error: 'Not currently in Champ Select' };
          }
          if (command.actionType === 'ban') {
            if (this.champSelectState.activeBanActionId === null) {
              return { ok: false, error: 'No active ban action available right now' };
            }
            const res = await this.lcu.performChampSelectAction(
              this.champSelectState.activeBanActionId,
              command.championId,
              true
            );
            void this.pollChampSelect();
            return res;
          }

          if (this.champSelectState.activePickActionId === null) {
            return { ok: false, error: 'No active pick action available right now' };
          }
          const completed = command.actionType === 'pick';
          const res = await this.lcu.performChampSelectAction(
            this.champSelectState.activePickActionId,
            command.championId,
            completed
          );
          void this.pollChampSelect();
          return res;
        }

        case 'toggle-overlay': {
          this.overlayEditMode = !this.overlayEditMode;
          this.overlayMode = this.overlayEditMode;
          this.overlayTelemetry = {
            ...this.overlayTelemetry,
            editMode: this.overlayEditMode,
          };
          this.onSyncOverlayWindow(
            Boolean(this.liveGameState?.active && this.settings.overlay.enabled),
            this.overlayEditMode
          );
          this.emitIfDiff(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, this.overlayTelemetry);
          this.emitStatusIfChanged();
          return { ok: true };
        }

        case 'set-overlay-edit-mode': {
          this.overlayEditMode = command.enabled;
          this.overlayMode = command.enabled;
          this.overlayTelemetry = {
            ...this.overlayTelemetry,
            editMode: this.overlayEditMode,
          };
          this.onSyncOverlayWindow(
            Boolean(this.liveGameState?.active && this.settings.overlay.enabled),
            this.overlayEditMode
          );
          this.emitIfDiff(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, this.overlayTelemetry);
          this.emitStatusIfChanged();
          return { ok: true };
        }

        case 'update-overlay-settings': {
          this.settings = {
            ...this.settings,
            overlay: {
              ...this.settings.overlay,
              ...command.patch,
              positions: {
                ...this.settings.overlay.positions,
                ...(command.patch.positions ?? {}),
              },
            },
          };
          this.saveSettings();
          this.onSyncOverlayWindow(
            Boolean(this.liveGameState?.active && this.settings.overlay.enabled),
            this.overlayEditMode
          );
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          return { ok: true };
        }

        case 'set-overlay-widget-pos': {
          this.settings = {
            ...this.settings,
            overlay: {
              ...this.settings.overlay,
              positions: {
                ...this.settings.overlay.positions,
                [command.widget]: {
                  x: Math.max(0, Math.min(96, Math.round(command.x * 10) / 10)),
                  y: Math.max(0, Math.min(96, Math.round(command.y * 10) / 10)),
                },
              },
            },
          };
          this.saveSettings();
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          return { ok: true };
        }

        case 'reset-overlay-positions': {
          this.settings = {
            ...this.settings,
            overlay: {
              ...this.settings.overlay,
              positions: { ...DEFAULT_OVERLAY_SETTINGS.positions },
            },
          };
          this.saveSettings();
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          return { ok: true };
        }

        case 'window-control': {
          this.onWindowControl(command.action);
          return { ok: true };
        }

        case 'restart-app': {
          this.onRestartApp();
          return { ok: true };
        }

        case 'update-settings': {
          this.settings = {
            ...this.settings,
            ...command.patch,
          };
          this.saveSettings();
          if (typeof command.patch.geminiApiKey === 'string') {
            this.gemini.setApiKey(command.patch.geminiApiKey);
          }
          if (command.patch.geminiModelPreference) {
            this.gemini.setModelPreference(command.patch.geminiModelPreference);
          }
          if (typeof command.patch.riotApiKey === 'string') {
            this.riotProfile.setRiotApiKey(command.patch.riotApiKey);
          }
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          this.emitStatusIfChanged();
          return { ok: true };
        }

        case 'request-coach-refresh': {
          if (this.liveGameState?.active && this.gemini.isConfigured()) {
            const insight = await this.gemini.coachLiveGame(
              this.liveGameState,
              this.ddragon.getPatch(),
              'manual',
              true
            );
            if (insight) {
              this.coachInsight = insight;
              this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, insight);
            }
            this.emitStatusIfChanged();
            return { ok: true };
          }
          if (this.champSelectState?.active && this.gemini.isConfigured()) {
            await this.triggerGeminiChampSelect(this.champSelectState, true);
            return { ok: true };
          }
          return { ok: false, error: 'Configure Gemini API Key in Settings to run live AI search' };
        }

        case 'test-gemini-connection': {
          const result = await this.gemini.testConnection();
          this.emitStatusIfChanged();
          return result.ok
            ? { ok: true, data: { model: result.model } }
            : { ok: false, error: result.error };
        }

        case 'live-chat-ask': {
          const text = command.message.trim();
          if (!text) return { ok: false, error: 'Empty message' };
          const userMsg: LiveChatMessage = {
            id: `usr-${Date.now()}`,
            sender: 'user',
            kind: 'user-question',
            gameTimeSec: this.liveGameState?.gameTimeSec ?? 0,
            timestamp: Date.now(),
            text,
          };
          this.liveChatMessages = [...this.liveChatMessages.slice(-29), userMsg];
          this.emitIfDiff(IPC_CHANNELS.LIVE_CHAT_UPDATE, this.liveChatMessages);

          const answer = await this.gemini.answerLiveGameQuestion(
            this.liveGameState,
            this.ddragon.getPatch(),
            text,
            this.liveChatMessages
          );
          this.liveChatMessages = [...this.liveChatMessages.slice(-29), answer];
          this.emitIfDiff(IPC_CHANNELS.LIVE_CHAT_UPDATE, this.liveChatMessages);
          return { ok: true, data: answer };
        }

        case 'live-chat-clear': {
          this.liveChatMessages = [];
          this.emitIfDiff(IPC_CHANNELS.LIVE_CHAT_UPDATE, []);
          return { ok: true };
        }

        case 'profile-sync-lcu': {
          await this.syncProfileFromLcu();
          return { ok: true };
        }

        case 'profile-search': {
          await this.searchRiotProfile(command.gameName, command.tagLine, command.region);
          return { ok: true };
        }

        case 'profile-logout': {
          this.profileState = emptyProfileState();
          this.settings = { ...this.settings, savedRiotAccount: null };
          this.saveSettings();
          this.emitIfDiff(IPC_CHANNELS.PROFILE_UPDATE, this.profileState);
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          return { ok: true };
        }

        case 'fetch-tier-list': {
          const patch = this.ddragon.getPatch();
          const cacheKey = `${patch}:${command.role}:${command.elo}`;
          const cached = this.tierListCache.get(cacheKey);
          if (cached && !command.forceRefresh) {
            return { ok: true, data: cached };
          }

          if (this.gemini.isConfigured()) {
            const liveRes = await this.gemini.fetchMetaTierList(
              command.role,
              command.elo,
              patch,
              this.ddragon
            );
            if (liveRes && liveRes.entries.length > 0) {
              const state: TierListState = {
                patch,
                role: command.role,
                elo: command.elo,
                source: 'gemini-live',
                loading: false,
                error: null,
                entries: liveRes.entries,
                sources: liveRes.sources,
                updatedAt: Date.now(),
              };
              this.tierListCache.set(cacheKey, state);
              return { ok: true, data: state };
            }
          }

          const baseline = this.buildBaselineTierList(command.role, command.elo);
          this.tierListCache.set(cacheKey, baseline);
          return { ok: true, data: baseline };
        }

        case 'analyze-match-macro': {
          const match = this.profileState.matches.find((m) => m.matchId === command.matchId);
          if (!match) {
            return { ok: false, error: 'Match not found in current profile history' };
          }
          const report = await this.gemini.analyzeMatchMacro(
            match,
            this.ddragon.getPatch(),
            this.ddragon
          );
          return { ok: true, data: report };
        }

        case 'analyze-draft-sim': {
          const roles: Role[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
          const toMembers = (names: string[], isAlly: boolean): ChampSelectMember[] =>
            roles.map((r, idx) => {
              const name = names[idx] ?? '';
              const dd = name ? this.ddragon.getChampionByName(name) : null;
              return {
                cellId: isAlly ? idx : idx + 5,
                championId: dd?.id ?? 0,
                championName: dd?.name ?? name,
                championKey: dd?.key ?? '',
                assignedPosition: r,
                isLockedIn: Boolean(dd),
                isLocalPlayer: isAlly && r === command.localRole,
                spell1Id: 4,
                spell2Id: 12,
              };
            });

          const myTeam = toMembers(command.allyChamps, true);
          const theirTeam = toMembers(command.enemyChamps, false);
          const bannedIds = new Set<number>();
          for (const b of command.bannedChamps) {
            const dd = this.ddragon.getChampionByName(b);
            if (dd?.id) bannedIds.add(dd.id);
          }

          let adjustments = new Map<string, GeminiVoteAdjustment>();
          let insight: CoachInsight | null = null;

          const baseEval = computeChampSelectVotes({
            localRole: command.localRole,
            localChampionId: 0,
            myTeam,
            theirTeam,
            bannedIds,
            ddragon: this.ddragon,
          });

          const simState: ChampSelectState = {
            active: true,
            phase: 'SIMULATION',
            timeLeftInPhaseSec: 0,
            localCellId: roles.indexOf(command.localRole),
            localRole: command.localRole,
            localChampionId: 0,
            localChampionName: '',
            localChampionKey: '',
            localLockedIn: false,
            activePickActionId: null,
            activeBanActionId: null,
            isMyTurnToPick: false,
            isMyTurnToBan: false,
            myTeam,
            theirTeam,
            bans: {
              myTeamBans: Array.from(bannedIds),
              theirTeamBans: [],
              myTeamBanNames: command.bannedChamps.filter(Boolean),
              theirTeamBanNames: [],
            },
            votes: baseEval.votes,
            banRecommendations: baseEval.banRecommendations,
            compSummary: baseEval.compSummary,
          };

          if (command.useGemini && this.gemini.isConfigured()) {
            const gRes = await this.gemini.refineChampSelect(
              simState,
              this.ddragon.getPatch(),
              true
            );
            if (gRes) {
              adjustments = gRes.adjustments;
              insight = gRes.insight;
            }
          }

          const finalEval = computeChampSelectVotes({
            localRole: command.localRole,
            localChampionId: 0,
            myTeam,
            theirTeam,
            bannedIds,
            ddragon: this.ddragon,
            geminiAdjustments: adjustments,
          });

          if (!insight) {
            insight = this.gemini.buildDeterministicChampSelectInsight({
              ...simState,
              votes: finalEval.votes,
              compSummary: finalEval.compSummary,
            });
          }

          const result: DraftSimResult = {
            localRole: command.localRole,
            votes: finalEval.votes.slice(0, 12),
            compSummary: finalEval.compSummary,
            insight,
          };
          return { ok: true, data: result };
        }

        case 'explore-champion-meta': {
          const result = await this.gemini.exploreChampionMeta(
            command.championName,
            command.role,
            command.enemyName,
            this.ddragon.getPatch(),
            this.ddragon
          );
          return { ok: true, data: result };
        }

        default:
          return { ok: false, error: 'Unknown command' };
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Command failed' };
    }
  }
}
