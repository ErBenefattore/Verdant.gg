export type AppMode = 'idle' | 'champ-select' | 'in-game';

export type Role = 'TOP' | 'JUNGLE' | 'MIDDLE' | 'BOTTOM' | 'UTILITY';

export type RiotRegion =
  | 'EUW1'
  | 'NA1'
  | 'KR'
  | 'EUN1'
  | 'BR1'
  | 'LA1'
  | 'LA2'
  | 'OC1'
  | 'TR1'
  | 'RU'
  | 'JP1'
  | 'SG2'
  | 'TW2'
  | 'VN2';

export const RIOT_REGIONS: Array<{ id: RiotRegion; label: string; routing: 'europe' | 'americas' | 'asia' | 'sea' }> = [
  { id: 'EUW1', label: 'Europe West', routing: 'europe' },
  { id: 'EUN1', label: 'Europe Nordic & East', routing: 'europe' },
  { id: 'NA1', label: 'North America', routing: 'americas' },
  { id: 'KR', label: 'Korea', routing: 'asia' },
  { id: 'BR1', label: 'Brazil', routing: 'americas' },
  { id: 'LA1', label: 'Latin America North', routing: 'americas' },
  { id: 'LA2', label: 'Latin America South', routing: 'americas' },
  { id: 'OC1', label: 'Oceania', routing: 'sea' },
  { id: 'TR1', label: 'Turkey', routing: 'europe' },
  { id: 'RU', label: 'Russia', routing: 'europe' },
  { id: 'JP1', label: 'Japan', routing: 'asia' },
  { id: 'SG2', label: 'Singapore', routing: 'sea' },
  { id: 'TW2', label: 'Taiwan', routing: 'sea' },
  { id: 'VN2', label: 'Vietnam', routing: 'sea' },
];

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ConnectionStatus {
  mode: AppMode;
  appVersion: string;
  lcuConnected: boolean;
  lcuPort: number | null;
  liveGameConnected: boolean;
  patch: string;
  ddragonReady: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
  geminiCooldownSec: number;
  geminiLastError: string | null;
  riotApiConfigured: boolean;
  hardwareAccelerationActive: boolean;
  mobileServerUrl: string | null;
  mobileLanIp: string | null;
  mobilePort: number;
  mobileQrDataUrl: string | null;
  mobileClientsConnected: number;
  overlayMode: boolean;
}

export interface LcuPushStatus {
  runePageStatus: 'idle' | 'replaced' | 'created' | 'failed';
  runePageId: number | null;
  runePageName: string | null;
  runePageMessage: string;
  runePageUpdatedAt: number | null;
  summonersStatus: 'idle' | 'pushed' | 'locked-or-restricted' | 'failed';
  summonersMessage: string;
  summonersUpdatedAt: number | null;
  itemSetStatus: 'idle' | 'pushed' | 'unsupported-or-blocked' | 'failed';
  itemSetMessage: string;
  itemSetUpdatedAt: number | null;
}

export interface ChampSelectMember {
  cellId: number;
  championId: number;
  championName: string;
  championKey: string;
  assignedPosition: Role;
  isLockedIn: boolean;
  isLocalPlayer: boolean;
  spell1Id: number;
  spell2Id: number;
}

export interface ChampVoteCandidate {
  championId: number;
  championKey: string;
  championName: string;
  score: number; // strictly [0.1, 5.0], step 0.1
  deterministicScore: number;
  geminiDelta: number;
  tier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
  reason: string;
  tags: string[];
  isBanned: boolean;
  isPicked: boolean;
  isHovered: boolean;
  roles: Role[];
  metaWinRate?: number;
}

export interface TeamCompSummary {
  allyAdCount: number;
  allyApCount: number;
  allyFrontline: number;
  allyHardCc: number;
  enemyTanks: number;
  enemyHealers: number;
  enemyShielders: number;
  enemyKiteThreat: number;
  enemyAdCount: number;
  enemyApCount: number;
}

export interface ChampBanCandidate {
  championId: number;
  championKey: string;
  championName: string;
  threatScore: number; // 0.1 - 5.0
  reason: string;
  tags: string[];
  isAlreadyBanned: boolean;
}

export interface ChampSelectState {
  active: boolean;
  phase: string;
  timeLeftInPhaseSec: number;
  localCellId: number;
  localRole: Role;
  localChampionId: number;
  localChampionName: string;
  localChampionKey: string;
  localLockedIn: boolean;
  activePickActionId: number | null;
  activeBanActionId: number | null;
  isMyTurnToPick: boolean;
  isMyTurnToBan: boolean;
  myTeam: ChampSelectMember[];
  theirTeam: ChampSelectMember[];
  bans: {
    myTeamBans: number[];
    theirTeamBans: number[];
    myTeamBanNames: string[];
    theirTeamBanNames: string[];
  };
  votes: ChampVoteCandidate[];
  banRecommendations: ChampBanCandidate[];
  compSummary: TeamCompSummary;
}

export interface SummonerSpellInfo {
  id: number;
  key: string;
  name: string;
}

export interface BuildItemEntry {
  id: number;
  name: string;
  gold: number;
  reason?: string;
  tag?: string;
  trigger?: string;
  priority?: 'core' | 'spike' | 'counter' | 'defensive';
}

export interface GenericBuildPlan {
  starter: BuildItemEntry[];
  boots: BuildItemEntry;
  core: BuildItemEntry[];
  situational: Array<BuildItemEntry & { tag: string; trigger: string }>;
}

export interface RuneSelection {
  primaryStyleId: number;
  primaryStyleName: string;
  subStyleId: number;
  subStyleName: string;
  selectedPerkIds: number[]; // 4 primary + 2 secondary + 3 stat shards = 9 perks
  perkNames: string[];
  shardNames: string[];
}

export interface RuneBuildPreset {
  index: 0 | 1 | 2;
  id: string;
  title: string;
  playstyleTag: string;
  matchupNote: string;
  championId: number;
  championKey: string;
  championName: string;
  role: Role;
  runes: RuneSelection;
  summoners: {
    spell1: SummonerSpellInfo;
    spell2: SummonerSpellInfo;
    reason: string;
  };
  genericBuild: GenericBuildPlan;
}

export interface RuneBuildState {
  championId: number;
  championKey: string;
  championName: string;
  role: Role;
  presets: RuneBuildPreset[];
  activePresetIndex: 0 | 1 | 2;
  manualPresetOverride: boolean;
  manualSummonerOverride: { spell1Id: number; spell2Id: number } | null;
  activeSummoners: {
    spell1: SummonerSpellInfo;
    spell2: SummonerSpellInfo;
  };
  pushStatus: LcuPushStatus;
}

export interface EnemyThreat {
  championName: string;
  championKey: string;
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  items: BuildItemEntry[];
  threatLevel: 'high' | 'medium' | 'low';
  threatScore: number;
  threatTags: string[];
  armorEst: number;
  mrEst: number;
  healingScore: number;
  shieldingScore: number;
}

export interface DynamicBuildRecommendation {
  itemId: number;
  name: string;
  goldCost: number;
  remainingGold: number;
  canAffordNow: boolean;
  score: number;
  category: 'next-buy' | 'component' | 'boots' | 'situational-pivot';
  reason: string;
  counterTags: string[];
}

export interface OverlayWidgetPosition {
  x: number; // percentage 0-100 of screen width
  y: number; // percentage 0-100 of screen height
}

export interface OverlaySettings {
  enabled: boolean;
  mapTimers: boolean;
  minimapSide: 'right' | 'left';
  minimapSizePx: number; // default 245px (matches 1080p standard LoL minimap)
  teamGoldTracker: boolean;
  monsterBuffTimer: boolean;
  damageTracker: boolean;
  ultimateTimers: boolean;
  positions: {
    mapTimers: OverlayWidgetPosition;
    teamGoldTracker: OverlayWidgetPosition;
    monsterBuffTimer: OverlayWidgetPosition;
    damageTracker: OverlayWidgetPosition;
    ultimateTimers: OverlayWidgetPosition;
  };
}

export interface JungleCampTimer {
  id: string;
  label: string;
  xPct: number; // 0-100 on minimap
  yPct: number; // 0-100 on minimap
  remainingSec: number; // 0 when alive/unknown
  respawnAtSec: number;
}

export interface TeamGoldMatchupRow {
  role: Role;
  allyChampionName: string;
  allyChampionKey: string;
  allyGold: number;
  enemyChampionName: string;
  enemyChampionKey: string;
  enemyGold: number;
  diff: number; // positive = ally ahead, negative = enemy ahead
}

export interface ActiveMonsterBuff {
  type: 'baron' | 'elder';
  team: 'ORDER' | 'CHAOS';
  remainingSec: number;
  holders: Array<{ championName: string; championKey: string }>;
}

export interface DamageBreakdown {
  physical: number;
  magic: number;
  trueDmg: number;
}

export interface AllyUltTimer {
  summonerName: string;
  championName: string;
  championKey: string;
  level: number;
  isDead: boolean;
  respawnSec: number;
  ultRemainingSec: number; // 0 = ready
  hpPct: number;
  resourcePct: number;
}

export interface LiveOverlayTelemetry {
  tabHeld: boolean;
  editMode: boolean;
  campTimers: JungleCampTimer[];
  teamGold: {
    allyTotal: number;
    enemyTotal: number;
    diff: number;
    rows: TeamGoldMatchupRow[];
  };
  activeBuffs: ActiveMonsterBuff[];
  damageTaken: DamageBreakdown;
  damageDealt: DamageBreakdown;
  allyUltTimers: AllyUltTimer[];
}
export interface GoldBreakpoint {
  label: string;
  targetGold: number;
  currentGold: number;
  deltaGold: number;
  reached: boolean;
}

export interface LiveGameState {
  active: boolean;
  gameTimeSec: number;
  gameMode: string;
  activePlayer: {
    summonerName: string;
    championName: string;
    championKey: string;
    championId: number;
    level: number;
    currentGold: number;
    kills: number;
    deaths: number;
    assists: number;
    cs: number;
    attackDamage: number;
    abilityPower: number;
    armor: number;
    magicResist: number;
    maxHealth: number;
    currentHealth: number;
    isDead: boolean;
    items: BuildItemEntry[];
  };
  enemyTeam: EnemyThreat[];
  enemyProfile: {
    avgArmor: number;
    avgMr: number;
    healingThreat: number; // 0-100
    shieldingThreat: number; // 0-100
    adThreatRatio: number; // 0-1
    apThreatRatio: number; // 0-1
    highPriorityThreats: EnemyThreat[];
  };
  baselineBuild: GenericBuildPlan | null;
  recommendations: DynamicBuildRecommendation[];
  nextRecallPlan: {
    headline: string;
    subtext: string;
    buyNow: DynamicBuildRecommendation[];
    goldBreakpoints: GoldBreakpoint[];
  };
}

export interface CoachInsight {
  id: string;
  source: 'gemini' | 'deterministic';
  trigger: 'champ-select' | 'recall' | 'enemy-spike' | 'manual';
  timestamp: number;
  headline: string;
  summary: string;
  keyPoints: string[];
  recommendedPivot?: string;
  modelUsed?: string;
  groundingSources?: GroundingSource[];
}

export interface LiveChatMessage {
  id: string;
  sender: 'coach' | 'user';
  kind: 'minute-update' | 'user-question' | 'answer' | 'system';
  gameTimeSec: number;
  timestamp: number;
  text: string;
  bullets?: string[];
  sources?: GroundingSource[];
  source?: 'gemini' | 'deterministic';
}

// ============================================================================
// RIOT PROFILE, MATCH HISTORY, STATS, TIER LIST, MACRO COACH & TOOLS
// ============================================================================

export interface RankedQueueInfo {
  queueType: 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR';
  tier: string; // e.g. IRON, BRONZE, SILVER, GOLD, PLATINUM, EMERALD, DIAMOND, MASTER, GRANDMASTER, CHALLENGER, UNRANKED
  division: string; // e.g. I, II, III, IV
  lp: number;
  wins: number;
  losses: number;
}

export interface RiotAccountInfo {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: RiotRegion;
  profileIconId: number;
  summonerLevel: number;
  soloRank: RankedQueueInfo | null;
  flexRank: RankedQueueInfo | null;
  isLocalLcuAccount: boolean;
}

export interface MatchHistoryEntry {
  matchId: string;
  queueId: number;
  queueLabel: 'Ranked Solo' | 'Ranked Flex' | 'Draft Pick' | 'ARAM' | 'Swiftplay' | 'Other';
  win: boolean;
  gameDurationSec: number;
  gameCreationMs: number;
  role: Role;
  championId: number;
  championKey: string;
  championName: string;
  opponentChampionKey: string;
  opponentChampionName: string;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  csPerMin: number;
  goldEarned: number;
  gpm: number;
  visionScore: number;
  damageDealt: number;
  killParticipation: number; // 0-100
  spell1Id: number;
  spell2Id: number;
  primaryStyleId: number;
  subStyleId: number;
  keystoneId: number;
  items: number[]; // up to 6 items + trinket
  aiDraftScore: number; // 0.1 - 5.0
  aiMacroScore: number; // 0.1 - 5.0
}

export interface LpPoint {
  label: string;
  date: string;
  lpValue: number; // absolute ranked score or LP
  displayRank: string;
  delta: number;
}

export interface ChampionStatEntry {
  championId: number;
  championKey: string;
  championName: string;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kdaRatio: number;
  avgCsPerMin: number;
  avgGpm: number;
  avgDraftScore: number;
  avgMacroScore: number;
}

export interface AccountStatsSummary {
  totalGames: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKda: number;
  avgCsPerMin: number;
  avgGpm: number;
  avgVisionPerMin: number;
  avgKillParticipation: number;
  avgDraftScore: number;
  avgMacroScore: number;
  last10: Array<{ matchId: string; win: boolean; championKey: string }>;
  roleBreakdown: Array<{ role: Role; games: number; winRate: number }>;
}

export interface RiotProfileState {
  loading: boolean;
  error: string | null;
  source: 'lcu' | 'riot-api' | 'none';
  account: RiotAccountInfo | null;
  matches: MatchHistoryEntry[];
  lpHistory: LpPoint[];
  accountStats: AccountStatsSummary;
  championStats: ChampionStatEntry[];
  lastUpdatedAt: number | null;
}

export interface TierListEntry {
  championId: number;
  championKey: string;
  championName: string;
  role: Role;
  tier: 'S+' | 'S' | 'A' | 'B' | 'C';
  winRate: number;
  pickRate: number;
  banRate: number;
  trend: 'up' | 'stable' | 'down';
  counters: string[];
  summary: string;
}

export interface TierListState {
  patch: string;
  role: Role;
  elo: string;
  source: 'gemini-live' | 'baseline';
  loading: boolean;
  error: string | null;
  entries: TierListEntry[];
  sources: GroundingSource[];
  updatedAt: number | null;
}

export interface MacroReviewReport {
  matchId: string;
  championName: string;
  championKey: string;
  opponentName: string;
  role: Role;
  win: boolean;
  overallScore: number;
  laningScore: number;
  economyScore: number;
  itemizationScore: number;
  macroImpactScore: number;
  headline: string;
  summary: string;
  strengths: string[];
  mistakes: string[];
  actionableDrills: string[];
  sources: GroundingSource[];
  source: 'gemini' | 'deterministic';
  generatedAt: number;
}

export interface MetaExplorerResult {
  championName: string;
  championKey: string;
  role: Role;
  enemyName?: string;
  patch: string;
  tier: string;
  winRateEst: string;
  summary: string;
  runesSummary: string;
  coreItems: string[];
  situationalItems: string[];
  strongAgainst: string[];
  weakAgainst: string[];
  patchNotesImpact: string;
  tips: string[];
  sources: GroundingSource[];
  source: 'gemini' | 'deterministic';
  generatedAt: number;
}

export interface DraftSimResult {
  localRole: Role;
  votes: ChampVoteCandidate[];
  compSummary: TeamCompSummary;
  insight: CoachInsight | null;
}

export type GeminiModelPreference =
  | 'auto'
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.1-flash-lite';

export interface UserSettings {
  hardwareAcceleration: boolean;
  autoPushRunes: boolean;
  autoPushSummoners: boolean;
  autoPushItemSet: boolean;
  preferredFlashSlot: 'D' | 'F';
  geminiEnabled: boolean;
  geminiModelPreference: GeminiModelPreference;
  overlay: OverlaySettings;
  mobilePort: number;
  geminiApiKey: string;
  riotApiKey: string;
  savedRiotAccount: {
    gameName: string;
    tagLine: string;
    region: RiotRegion;
  } | null;
}

export interface VerdantSnapshot {
  status: ConnectionStatus;
  champSelect: ChampSelectState | null;
  runeBuild: RuneBuildState | null;
  liveGame: LiveGameState | null;
  overlayTelemetry: LiveOverlayTelemetry;
  coachInsight: CoachInsight | null;
  liveChat: LiveChatMessage[];
  profile: RiotProfileState;
  settings: UserSettings;
}

export type ClientCommand =
  | { type: 'select-rune-preset'; index: 0 | 1 | 2; forcePush?: boolean }
  | { type: 'swap-summoners' }
  | { type: 'set-summoners'; spell1Id: number; spell2Id: number }
  | { type: 'reset-overrides' }
  | { type: 'push-now' }
  | { type: 'champ-select-action'; actionType: 'hover' | 'pick' | 'ban'; championId: number }
  | { type: 'toggle-overlay' }
  | { type: 'set-overlay-edit-mode'; enabled: boolean }
  | { type: 'update-overlay-settings'; patch: Partial<OverlaySettings> }
  | {
      type: 'set-overlay-widget-pos';
      widget: keyof OverlaySettings['positions'];
      x: number;
      y: number;
    }
  | { type: 'reset-overlay-positions' }
  | { type: 'update-settings'; patch: Partial<UserSettings> }
  | { type: 'request-coach-refresh' }
  | { type: 'test-gemini-connection' }
  | { type: 'live-chat-ask'; message: string }
  | { type: 'live-chat-clear' }
  | { type: 'restart-app' }
  | { type: 'window-control'; action: 'minimize' | 'maximize' | 'close' }
  | { type: 'profile-sync-lcu' }
  | { type: 'profile-search'; gameName: string; tagLine: string; region: RiotRegion }
  | { type: 'profile-logout' }
  | { type: 'fetch-tier-list'; role: Role; elo: string; forceRefresh?: boolean }
  | { type: 'analyze-match-macro'; matchId: string }
  | {
      type: 'analyze-draft-sim';
      localRole: Role;
      allyChamps: string[];
      enemyChamps: string[];
      bannedChamps: string[];
      useGemini?: boolean;
    }
  | {
      type: 'explore-champion-meta';
      championName: string;
      role: Role;
      enemyName?: string;
    };

export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
  enabled: true,
  mapTimers: true,
  minimapSide: 'right',
  minimapSizePx: 245,
  teamGoldTracker: true,
  monsterBuffTimer: true,
  damageTracker: true,
  ultimateTimers: true,
  positions: {
    mapTimers: { x: 86, y: 76 },
    teamGoldTracker: { x: 38, y: 18 },
    monsterBuffTimer: { x: 38, y: 4 },
    damageTracker: { x: 74, y: 40 },
    ultimateTimers: { x: 72, y: 66 },
  },
};

export const DEFAULT_SETTINGS: UserSettings = {
  hardwareAcceleration: true,
  autoPushRunes: true,
  autoPushSummoners: true,
  autoPushItemSet: true,
  preferredFlashSlot: 'F',
  geminiEnabled: true,
  geminiModelPreference: 'auto',
  overlay: DEFAULT_OVERLAY_SETTINGS,
  mobilePort: 3847,
  geminiApiKey: '',
  riotApiKey: '',
  savedRiotAccount: null,
};
