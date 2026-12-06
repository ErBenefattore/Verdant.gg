import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_SETTINGS,
  type AppMode,
  type ChampSelectMember,
  type ChampSelectState,
  type ClientCommand,
  type CoachInsight,
  type ConnectionStatus,
  type LcuPushStatus,
  type LiveGameState,
  type MockScenarioId,
  type Role,
  type RuneBuildPreset,
  type RuneBuildState,
  type UserSettings,
  type VerdantSnapshot,
} from '../../shared/types';
import { IPC_CHANNELS } from '../../shared/ipc';
import { DataDragonService } from '../services/ddragon';
import { LcuClientService, type LcuChampSelectSession } from '../services/lcuClient';
import { LiveClientService } from '../services/liveClient';
import {
  computeChampSelectVotes,
  type GeminiVoteAdjustment,
} from '../engine/champSelectVoter';
import { generateThreeRuneBuildPresets } from '../engine/runeAndBuildPresets';
import { solveDynamicLiveBuild } from '../engine/buildSolver';
import { GeminiCoachService } from '../engine/geminiCoach';
import { MockMatchSimulator } from '../engine/mockSimulator';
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
  private readonly emitToRenderer: EmitFn;
  private readonly onToggleOverlay: () => boolean;

  private readonly ddragon: DataDragonService;
  private readonly lcu: LcuClientService;
  private readonly liveClient: LiveClientService;
  private readonly gemini: GeminiCoachService;
  private readonly mockSim: MockMatchSimulator;
  private readonly mobileBridge: MobileBridgeServer;

  private settings: UserSettings;
  private overlayMode = false;
  private mockMode = false;

  private champSelectState: ChampSelectState | null = null;
  private runeBuildState: RuneBuildState | null = null;
  private liveGameState: LiveGameState | null = null;
  private coachInsight: CoachInsight | null = null;

  // Diff cache so IPC & WebSocket only fire on meaningful state changes
  private lastHashes = new Map<string, string>();

  // Session tracking
  private geminiDraftAdjustments = new Map<string, GeminiVoteAdjustment>();
  private lastDraftGeminiKey = '';
  private lastLiveEnemyKills = 0;
  private lastLiveRecallPrompted = false;
  private lastAutoPushedKey = '';
  private activeChampSelectSessionId = '';
  private inChampSelect = false;

  // Timers
  private lcuDiscoveryTimer: NodeJS.Timeout | null = null;
  private champSelectTimer: NodeJS.Timeout | null = null;
  private liveGameTimer: NodeJS.Timeout | null = null;
  private tickingLcu = false;
  private tickingLive = false;

  constructor(params: {
    userDataPath: string;
    staticDir: string;
    emitToRenderer: EmitFn;
    onToggleOverlay: () => boolean;
  }) {
    this.userDataPath = params.userDataPath;
    this.settingsPath = path.join(this.userDataPath, 'settings.json');
    this.emitToRenderer = params.emitToRenderer;
    this.onToggleOverlay = params.onToggleOverlay;

    this.settings = this.loadSettings();
    const envPort = Number(process.env.VERDANT_MOBILE_PORT);
    if (Number.isFinite(envPort) && envPort > 1024 && envPort < 65535) {
      this.settings.mobilePort = envPort;
    }

    this.ddragon = new DataDragonService(this.userDataPath);
    this.lcu = new LcuClientService(this.userDataPath);
    this.liveClient = new LiveClientService();
    this.gemini = new GeminiCoachService();
    this.mockSim = new MockMatchSimulator();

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
        championPool:
          Array.isArray(parsed.championPool) && parsed.championPool.length > 0
            ? parsed.championPool
            : [...DEFAULT_SETTINGS.championPool],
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

    // Download/load Data Dragon cache asynchronously so window opens instantaneously
    void this.ddragon.initialize().then(() => {
      this.emitStatusIfChanged();
      if (this.mockMode) {
        void this.refreshMockState();
      }
    });

    // Immediate initial discovery probe
    void this.lcu.discoverCredentials().then(() => this.emitStatusIfChanged());

    // LCU Discovery heartbeat (every 4s when disconnected)
    this.lcuDiscoveryTimer = setInterval(() => {
      if (!this.lcu.isConnected()) {
        void this.lcu.discoverCredentials().then(() => this.emitStatusIfChanged());
      }
    }, 4000);

    // LCU Champ Select poller (every 1.2s when connected and not in mock mode)
    this.champSelectTimer = setInterval(() => {
      if (this.mockMode || this.tickingLcu || !this.lcu.isConnected()) return;
      this.tickingLcu = true;
      void this.pollChampSelect().finally(() => {
        this.tickingLcu = false;
      });
    }, 1200);

    // Live Client Data API poller (every 2s, per spec)
    this.liveGameTimer = setInterval(() => {
      if (this.mockMode || this.tickingLive) return;
      this.tickingLive = true;
      void this.pollLiveGame().finally(() => {
        this.tickingLive = false;
      });
    }, 2000);
  }

  public async stop(): Promise<void> {
    if (this.lcuDiscoveryTimer) clearInterval(this.lcuDiscoveryTimer);
    if (this.champSelectTimer) clearInterval(this.champSelectTimer);
    if (this.liveGameTimer) clearInterval(this.liveGameTimer);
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
      lcuConnected: this.lcu.isConnected(),
      lcuPort: this.lcu.getPort(),
      liveGameConnected: this.liveClient.isConnected(),
      patch: this.ddragon.getPatch(),
      ddragonReady: this.ddragon.isReady(),
      geminiConfigured: this.gemini.isConfigured(),
      geminiModel: this.gemini.getModel(),
      geminiCooldownSec: this.gemini.getCooldownRemainingSec(),
      geminiLastError: this.gemini.getLastError(),
      mobileServerUrl: mobile.mobileUrl,
      mobileLanIp: mobile.lanIp,
      mobilePort: mobile.port,
      mobileQrDataUrl: mobile.qrDataUrl,
      mobileClientsConnected: mobile.clientsConnected,
      overlayMode: this.overlayMode,
      mockMode: this.mockMode,
      mockScenario: this.mockSim.getScenario(),
    };
  }

  public getSnapshot(): VerdantSnapshot {
    return {
      status: this.getStatus(),
      champSelect: this.champSelectState,
      runeBuild: this.runeBuildState,
      liveGame: this.liveGameState,
      coachInsight: this.coachInsight,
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
      // Clean up stale [LushCoach] rune pages from prior sessions on Champ Select entry
      void this.lcu.cleanupStaleManagedPages(this.activeChampSelectSessionId);
    }

    await this.processChampSelectSession(session);
  }

  private async processChampSelectSession(session: LcuChampSelectSession): Promise<void> {
    const flatActions = (session.actions ?? []).flat();

    const getLockedMap = () => {
      const locked = new Map<number, boolean>();
      const hoveredChamp = new Map<number, number>();
      for (const act of flatActions) {
        if (act.type === 'pick') {
          if (act.championId > 0) hoveredChamp.set(act.actorCellId, act.championId);
          if (act.completed) locked.set(act.actorCellId, true);
        }
      }
      return { locked, hoveredChamp };
    };

    const { locked, hoveredChamp } = getLockedMap();

    const mapMembers = (list: LcuChampSelectSession['myTeam'], isMyTeam: boolean): ChampSelectMember[] =>
      (list ?? []).map((p) => {
        const champId = p.championId || hoveredChamp.get(p.cellId) || p.championPickIntent || 0;
        const dd = champId > 0 ? this.ddragon.getChampionById(champId) : null;
        return {
          cellId: p.cellId,
          championId: champId,
          championName: dd?.name ?? (champId > 0 ? `Champ #${champId}` : ''),
          championKey: dd?.key ?? '',
          assignedPosition: mapLcuPositionToRole(p.assignedPosition),
          isLockedIn: Boolean(locked.get(p.cellId) || (p.championId > 0 && !flatActions.some((a) => a.actorCellId === p.cellId && a.type === 'pick' && !a.completed))),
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
    // Also capture completed ban actions if bans arrays are empty
    for (const act of flatActions) {
      if (act.type === 'ban' && act.completed && act.championId > 0) {
        if (!myTeamBans.includes(act.championId) && !theirTeamBans.includes(act.championId)) {
          theirTeamBans.push(act.championId);
        }
      }
    }

    const bannedSet = new Set<number>([...myTeamBans, ...theirTeamBans]);
    const phase = session.timer?.phase ?? 'BAN_PICK';
    const timeLeftSec = Math.max(0, Math.round((session.timer?.adjustedTimeLeftInPhase ?? 0) / 1000));

    const { votes, compSummary } = computeChampSelectVotes({
      championPool: this.settings.championPool,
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
      myTeam,
      theirTeam,
      bans: {
        myTeamBans,
        theirTeamBans,
        myTeamBanNames: myTeamBans.map((id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`),
        theirTeamBanNames: theirTeamBans.map((id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`),
      },
      votes,
      compSummary,
    };

    this.champSelectState = nextState;
    this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, nextState);
    this.emitStatusIfChanged();

    // Update 3 Rune + Summoner + Paired Generic Build presets whenever a local champion is hovered/locked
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

    // Event-triggered Gemini draft refinement (hover/lock change or entering finalization)
    const draftEventKey = `${localChampionId}:${localLockedIn}:${phase}:${theirTeam.filter((e) => e.championId > 0).length}`;
    if (
      this.settings.geminiEnabled &&
      this.gemini.isConfigured() &&
      draftEventKey !== this.lastDraftGeminiKey &&
      (localChampionId > 0 || phase === 'FINALIZATION')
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

    // Auto-push Option 1 cleanly on lock-in (once per champ+preset combination, respecting manual overrides)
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
    const now = Date.now();

    if (this.mockMode) {
      this.runeBuildState = {
        ...this.runeBuildState,
        pushStatus: {
          runePageStatus: 'mock-pushed',
          runePageId: 777101,
          runePageName: `[LushCoach] ${preset.championName} · ${preset.title}`,
          runePageMessage: `Mock replaced single [LushCoach] slot (#777101) — 0 clutter`,
          runePageUpdatedAt: now,
          summonersStatus: 'mock-pushed',
          summonersMessage: `Mock pushed ${this.ddragon.getSummonerSpell(spell1Id).name} + ${this.ddragon.getSummonerSpell(spell2Id).name}`,
          summonersUpdatedAt: now,
          itemSetStatus: 'mock-pushed',
          itemSetMessage: `Mock synced paired generic build (${preset.playstyleTag})`,
          itemSetUpdatedAt: now,
        },
      };
      this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);
      return;
    }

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
        this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, null);
        this.emitStatusIfChanged();
      }
      return;
    }

    await this.processLiveGameData(raw);
  }

  private async processLiveGameData(raw: Awaited<ReturnType<LiveClientService['pollAllGameData']>>): Promise<void> {
    if (!raw) return;

    // Ensure we have a matching baseline build for the active champion (even if app launched mid-game)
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

    const activePreset = this.runeBuildState?.presets[this.runeBuildState.activePresetIndex] ?? null;
    const solved = solveDynamicLiveBuild({
      raw,
      baselineBuild: activePreset?.genericBuild ?? null,
      ddragon: this.ddragon,
    });

    this.liveGameState = solved;
    this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, solved);
    this.emitStatusIfChanged();

    // Event-driven Gemini trigger: recall/fountain >= 800g OR major enemy kill spike (>= +3 kills)
    const enemyTotalKills = solved.enemyTeam.reduce((sum, e) => sum + e.kills, 0);
    const enemySpiked = this.lastLiveEnemyKills > 0 && enemyTotalKills >= this.lastLiveEnemyKills + 3;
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
      void this.gemini.coachLiveGame(solved, trigger, false).then((insight) => {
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
  }

  private async triggerGeminiChampSelect(state: ChampSelectState, force: boolean): Promise<void> {
    const res = await this.gemini.refineChampSelect(state, force);
    if (!res) {
      this.emitStatusIfChanged();
      return;
    }
    this.geminiDraftAdjustments = res.adjustments;
    this.coachInsight = res.insight;
    this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, res.insight);

    // Recompute votes with Gemini refinements applied
    if (this.champSelectState) {
      const bannedSet = new Set([
        ...this.champSelectState.bans.myTeamBans,
        ...this.champSelectState.bans.theirTeamBans,
      ]);
      const { votes, compSummary } = computeChampSelectVotes({
        championPool: this.settings.championPool,
        localRole: this.champSelectState.localRole,
        localChampionId: this.champSelectState.localChampionId,
        myTeam: this.champSelectState.myTeam,
        theirTeam: this.champSelectState.theirTeam,
        bannedIds: bannedSet,
        ddragon: this.ddragon,
        geminiAdjustments: this.geminiDraftAdjustments,
      });
      this.champSelectState = { ...this.champSelectState, votes, compSummary };
      this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, this.champSelectState);
    }
    this.emitStatusIfChanged();
  }

  private async refreshMockState(): Promise<void> {
    if (!this.mockMode) return;

    if (this.mockSim.isChampSelectScenario()) {
      this.liveGameState = null;
      this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, null);

      const mockDraft = this.mockSim.getMockDraft();
      const bannedSet = new Set([...mockDraft.myTeamBans, ...mockDraft.theirTeamBans]);
      const { votes, compSummary } = computeChampSelectVotes({
        championPool: this.settings.championPool,
        localRole: mockDraft.localRole,
        localChampionId: mockDraft.localChampionId,
        myTeam: mockDraft.myTeam,
        theirTeam: mockDraft.theirTeam,
        bannedIds: bannedSet,
        ddragon: this.ddragon,
        geminiAdjustments: this.geminiDraftAdjustments,
      });

      this.champSelectState = {
        active: true,
        phase: mockDraft.phase,
        timeLeftInPhaseSec: mockDraft.timeLeftInPhaseSec,
        localCellId: mockDraft.myTeam.find((m) => m.isLocalPlayer)?.cellId ?? 0,
        localRole: mockDraft.localRole,
        localChampionId: mockDraft.localChampionId,
        localChampionName: mockDraft.localChampionName,
        localChampionKey: mockDraft.localChampionKey,
        localLockedIn: mockDraft.localLockedIn,
        myTeam: mockDraft.myTeam,
        theirTeam: mockDraft.theirTeam,
        bans: {
          myTeamBans: mockDraft.myTeamBans,
          theirTeamBans: mockDraft.theirTeamBans,
          myTeamBanNames: mockDraft.myTeamBans.map((id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`),
          theirTeamBanNames: mockDraft.theirTeamBans.map((id) => this.ddragon.getChampionById(id)?.name ?? `#${id}`),
        },
        votes,
        compSummary,
      };

      this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, this.champSelectState);

      await this.syncRuneBuildPresetsForChampion({
        championId: mockDraft.localChampionId,
        championName: mockDraft.localChampionName,
        championKey: mockDraft.localChampionKey,
        role: mockDraft.localRole,
        compSummary,
        shouldAutoPush: mockDraft.localLockedIn,
      });

      this.coachInsight = this.gemini.buildDeterministicChampSelectInsight(this.champSelectState);
      this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, this.coachInsight);
      this.emitStatusIfChanged();
      return;
    }

    // Mock Live Game Scenario
    this.champSelectState = null;
    this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, null);
    const raw = this.mockSim.getMockLiveGame();
    await this.processLiveGameData(raw);
    this.emitStatusIfChanged();
  }

  public async handleCommand(command: ClientCommand): Promise<{ ok: boolean; error?: string }> {
    try {
      switch (command.type) {
        case 'select-rune-preset': {
          if (!this.runeBuildState) return { ok: false, error: 'No champion active' };
          const idx = command.index;
          const preset = this.runeBuildState.presets[idx];
          if (!preset) return { ok: false, error: 'Invalid preset index' };

          // Keep manual summoner override if set, otherwise adopt preset's optimal summoners
          const nextSumms = this.runeBuildState.manualSummonerOverride
            ? {
                spell1: this.ddragon.getSummonerSpell(this.runeBuildState.manualSummonerOverride.spell1Id),
                spell2: this.ddragon.getSummonerSpell(this.runeBuildState.manualSummonerOverride.spell2Id),
              }
            : {
                spell1: preset.summoners.spell1,
                spell2: preset.summoners.spell2,
              };

          this.runeBuildState = {
            ...this.runeBuildState,
            activePresetIndex: idx,
            manualPresetOverride: true,
            activeSummoners: nextSumms,
          };
          this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, this.runeBuildState);

          // Selecting any option immediately pushes runes + summoners + paired generic build
          await this.executeLcuPush(preset, nextSumms.spell1.id, nextSumms.spell2.id);

          // If in live game (or mock live game), recalculate dynamic recommendations from the newly paired baseline build!
          if (this.mockMode && !this.mockSim.isChampSelectScenario()) {
            await this.processLiveGameData(this.mockSim.getMockLiveGame());
          }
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
          if (!this.runeBuildState) return { ok: true };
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
          if (!this.runeBuildState) return { ok: false, error: 'No active preset' };
          const preset = this.runeBuildState.presets[this.runeBuildState.activePresetIndex];
          const { spell1, spell2 } = this.runeBuildState.activeSummoners;
          await this.executeLcuPush(preset, spell1.id, spell2.id);
          return { ok: true };
        }

        case 'toggle-mock': {
          this.mockMode = command.enabled;
          this.lastAutoPushedKey = '';
          if (this.mockMode) {
            await this.refreshMockState();
          } else {
            this.champSelectState = null;
            this.liveGameState = null;
            this.runeBuildState = null;
            this.coachInsight = null;
            this.emitIfDiff(IPC_CHANNELS.CHAMP_SELECT_UPDATE, null);
            this.emitIfDiff(IPC_CHANNELS.GAME_STATE_UPDATE, null);
            this.emitIfDiff(IPC_CHANNELS.RUNE_BUILD_STATE, null);
            this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, null);
            this.emitStatusIfChanged();
          }
          return { ok: true };
        }

        case 'set-mock-scenario': {
          this.mockSim.setScenario(command.scenario as MockScenarioId);
          this.mockMode = true;
          this.lastAutoPushedKey = '';
          await this.refreshMockState();
          return { ok: true };
        }

        case 'mock-select-champion': {
          this.mockSim.selectChampion(command.championName, Boolean(command.lockIn));
          if (!this.mockMode) this.mockMode = true;
          await this.refreshMockState();
          return { ok: true };
        }

        case 'mock-adjust-gold': {
          this.mockSim.adjustGold(command.delta);
          if (this.mockMode && !this.mockSim.isChampSelectScenario()) {
            await this.refreshMockState();
          }
          return { ok: true };
        }

        case 'toggle-overlay': {
          this.overlayMode = this.onToggleOverlay();
          this.emitStatusIfChanged();
          return { ok: true };
        }

        case 'update-settings': {
          this.settings = {
            ...this.settings,
            ...command.patch,
          };
          this.saveSettings();
          this.emitIfDiff(IPC_CHANNELS.SETTINGS_UPDATE, this.settings);
          if (this.mockMode) {
            await this.refreshMockState();
          }
          return { ok: true };
        }

        case 'request-coach-refresh': {
          if (this.champSelectState?.active) {
            if (this.settings.geminiEnabled && this.gemini.isConfigured()) {
              await this.triggerGeminiChampSelect(this.champSelectState, true);
            } else {
              this.coachInsight = this.gemini.buildDeterministicChampSelectInsight(this.champSelectState);
              this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, this.coachInsight);
            }
          } else if (this.liveGameState?.active) {
            if (this.settings.geminiEnabled && this.gemini.isConfigured()) {
              const insight = await this.gemini.coachLiveGame(this.liveGameState, 'manual', true);
              if (insight) {
                this.coachInsight = insight;
                this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, insight);
              }
            } else {
              this.coachInsight = this.gemini.buildDeterministicLiveInsight(this.liveGameState);
              this.emitIfDiff(IPC_CHANNELS.COACH_INSIGHT, this.coachInsight);
            }
          }
          this.emitStatusIfChanged();
          return { ok: true };
        }
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Command error' };
    }
  }
}
