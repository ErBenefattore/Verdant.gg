import type {
  ChampSelectState,
  ClientCommand,
  CoachInsight,
  ConnectionStatus,
  LiveChatMessage,
  LiveGameState,
  LiveOverlayTelemetry,
  RiotProfileState,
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
  OVERLAY_TELEMETRY_UPDATE: 'overlay-telemetry-update',
  COACH_INSIGHT: 'coach-insight',
  LIVE_CHAT_UPDATE: 'live-chat-update',
  PROFILE_UPDATE: 'profile-update',
  SETTINGS_UPDATE: 'settings-update',
  OPEN_ITEMIZATION_COACH: 'open-itemization-coach',
} as const;

export interface CommandResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface VerdantBridgeAPI {
  getSnapshot: () => Promise<VerdantSnapshot>;
  dispatchCommand: <T = unknown>(command: ClientCommand) => Promise<CommandResult<T>>;
  onStatusUpdate: (cb: (status: ConnectionStatus) => void) => () => void;
  onChampSelectUpdate: (cb: (state: ChampSelectState | null) => void) => () => void;
  onRuneBuildState: (cb: (state: RuneBuildState | null) => void) => () => void;
  onGameStateUpdate: (cb: (state: LiveGameState | null) => void) => () => void;
  onOverlayTelemetryUpdate: (cb: (telemetry: LiveOverlayTelemetry) => void) => () => void;
  onCoachInsight: (cb: (insight: CoachInsight | null) => void) => () => void;
  onLiveChatUpdate: (cb: (messages: LiveChatMessage[]) => void) => () => void;
  onProfileUpdate: (cb: (profile: RiotProfileState) => void) => () => void;
  onSettingsUpdate: (cb: (settings: UserSettings) => void) => () => void;
  onOpenItemizationCoach: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    verdantAPI?: VerdantBridgeAPI;
  }
}
