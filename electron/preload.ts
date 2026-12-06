import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, type CommandResult, type VerdantBridgeAPI } from '../src/shared/ipc';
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
} from '../src/shared/types';

function createListener<T>(channel: string, cb: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T) => {
    cb(payload);
  };
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const verdantAPI: VerdantBridgeAPI = {
  getSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SNAPSHOT) as Promise<VerdantSnapshot>,
  dispatchCommand: <T = unknown>(command: ClientCommand) =>
    ipcRenderer.invoke(IPC_CHANNELS.DISPATCH_COMMAND, command) as Promise<CommandResult<T>>,
  onStatusUpdate: (cb) => createListener<ConnectionStatus>(IPC_CHANNELS.STATUS_UPDATE, cb),
  onChampSelectUpdate: (cb) =>
    createListener<ChampSelectState | null>(IPC_CHANNELS.CHAMP_SELECT_UPDATE, cb),
  onRuneBuildState: (cb) =>
    createListener<RuneBuildState | null>(IPC_CHANNELS.RUNE_BUILD_STATE, cb),
  onGameStateUpdate: (cb) =>
    createListener<LiveGameState | null>(IPC_CHANNELS.GAME_STATE_UPDATE, cb),
  onOverlayTelemetryUpdate: (cb) =>
    createListener<LiveOverlayTelemetry>(IPC_CHANNELS.OVERLAY_TELEMETRY_UPDATE, cb),
  onCoachInsight: (cb) => createListener<CoachInsight | null>(IPC_CHANNELS.COACH_INSIGHT, cb),
  onLiveChatUpdate: (cb) => createListener<LiveChatMessage[]>(IPC_CHANNELS.LIVE_CHAT_UPDATE, cb),
  onProfileUpdate: (cb) => createListener<RiotProfileState>(IPC_CHANNELS.PROFILE_UPDATE, cb),
  onSettingsUpdate: (cb) => createListener<UserSettings>(IPC_CHANNELS.SETTINGS_UPDATE, cb),
  onOpenItemizationCoach: (cb) => {
    const handler = () => cb();
    ipcRenderer.on(IPC_CHANNELS.OPEN_ITEMIZATION_COACH, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.OPEN_ITEMIZATION_COACH, handler);
    };
  },
};

contextBridge.exposeInMainWorld('verdantAPI', verdantAPI);
