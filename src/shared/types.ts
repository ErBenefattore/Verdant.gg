export type AppMode = 'idle' | 'champ-select' | 'in-game';

export type Role = 'TOP' | 'JUNGLE' | 'MIDDLE' | 'BOTTOM' | 'UTILITY';

export type MockScenarioId =
  | 'champ-select-top'
  | 'champ-select-mid'
  | 'champ-select-jg'
  | 'in-game-healing-bruisers'
  | 'in-game-heavy-tanks'
  | 'in-game-snowball-carry';

export interface ConnectionStatus {
  mode: AppMode;
  lcuConnected: boolean;
  lcuPort: number | null;
  liveGameConnected: boolean;
  patch: string;
  ddragonReady: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
  geminiCooldownSec: number;
  geminiLastError: string | null;
  mobileServerUrl: string | null;
  mobileLanIp: string | null;
  mobilePort: number;
  mobileQrDataUrl: string | null;
  mobileClientsConnected: number;
  overlayMode: boolean;
  mockMode: boolean;
  mockScenario: MockScenarioId;
}

export interface LcuPushStatus {
  runePageStatus: 'idle' | 'replaced' | 'created' | 'failed' | 'mock-pushed';
  runePageId: number | null;
  runePageName: string | null;
  runePageMessage: string;
  runePageUpdatedAt: number | null;
  summonersStatus: 'idle' | 'pushed' | 'locked-or-restricted' | 'failed' | 'mock-pushed';
  summonersMessage: string;
  summonersUpdatedAt: number | null;
  itemSetStatus: 'idle' | 'pushed' | 'unsupported-or-blocked' | 'failed' | 'mock-pushed';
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
  myTeam: ChampSelectMember[];
  theirTeam: ChampSelectMember[];
  bans: {
    myTeamBans: number[];
    theirTeamBans: number[];
    myTeamBanNames: string[];
    theirTeamBanNames: string[];
  };
  votes: ChampVoteCandidate[];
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
}

export interface UserSettings {
  championPool: string[];
  autoPushRunes: boolean;
  autoPushSummoners: boolean;
  autoPushItemSet: boolean;
  preferredFlashSlot: 'D' | 'F';
  geminiEnabled: boolean;
  mobilePort: number;
}

export interface VerdantSnapshot {
  status: ConnectionStatus;
  champSelect: ChampSelectState | null;
  runeBuild: RuneBuildState | null;
  liveGame: LiveGameState | null;
  coachInsight: CoachInsight | null;
  settings: UserSettings;
}

export type ClientCommand =
  | { type: 'select-rune-preset'; index: 0 | 1 | 2; forcePush?: boolean }
  | { type: 'swap-summoners' }
  | { type: 'set-summoners'; spell1Id: number; spell2Id: number }
  | { type: 'reset-overrides' }
  | { type: 'push-now' }
  | { type: 'toggle-mock'; enabled: boolean }
  | { type: 'set-mock-scenario'; scenario: MockScenarioId }
  | { type: 'mock-select-champion'; championName: string; lockIn?: boolean }
  | { type: 'mock-adjust-gold'; delta: number }
  | { type: 'toggle-overlay' }
  | { type: 'update-settings'; patch: Partial<UserSettings> }
  | { type: 'request-coach-refresh' };

export const DEFAULT_CHAMPION_POOL: string[] = [
  'Yasuo',
  'Darius',
  'Camille',
  'Diana',
  'Malzahar',
  'Trundle',
  'Nasus',
  'Sion',
  "Cho'Gath",
];

export const DEFAULT_SETTINGS: UserSettings = {
  championPool: [...DEFAULT_CHAMPION_POOL],
  autoPushRunes: true,
  autoPushSummoners: true,
  autoPushItemSet: true,
  preferredFlashSlot: 'F',
  geminiEnabled: true,
  mobilePort: 3847,
};
