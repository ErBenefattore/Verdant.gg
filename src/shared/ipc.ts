import type {
  ChampSelectState,
  ClientCommand,
  CoachInsight,
  ConnectionStatus,
  LiveGameState,
  RuneBuildState,
  UserSettings,
  VerdantSnapshot,
} from './types';

export const IPC_CHANNELS = {
  // Renderer -> Main invoke
  GET_SNAPSHOT: 'verdant:get-snapshot',
  DISPATCH_COMMAND: 'verdant:dispatch-command',

  // Main -> Renderer push events (emitted only on meaningful diffs)
  STATUS_UPDATE: 'status-update',
  CHAMP_SELECT_UPDATE: 'champ-select-update',
  RUNE_BUILD_STATE: 'rune-build-state',
  GAME_STATE_UPDATE: 'game-state-update',
  COACH_INSIGHT: 'coach-insight',
  SETTINGS_UPDATE: 'settings-update',
} as const;

export interface VerdantBridgeAPI {
  getSnapshot: () => Promise<VerdantSnapshot>;
  dispatchCommand: (command: ClientCommand) => Promise<{ ok: boolean; error?: string }>;
  onStatusUpdate: (cb: (status: ConnectionStatus) => void) => () => void;
  onChampSelectUpdate: (cb: (state: ChampSelectState | null) => void) => () => void;
  onRuneBuildState: (cb: (state: RuneBuildState | null) => void) => () => void;
  onGameStateUpdate: (cb: (state: LiveGameState | null) => void) => () => void;
  onCoachInsight: (cb: (insight: CoachInsight | null) => void) => () => void;
  onSettingsUpdate: (cb: (settings: UserSettings) => void) => () => void;
}

declare global {
  interface Window {
    verdantAPI?: VerdantBridgeAPI;
  }
}
