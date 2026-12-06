import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, type VerdantBridgeAPI } from '../src/shared/ipc';
import type {
  ChampSelectState,
  ClientCommand,
  CoachInsight,
  ConnectionStatus,
  LiveGameState,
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
  dispatchCommand: (command: ClientCommand) =>
    ipcRenderer.invoke(IPC_CHANNELS.DISPATCH_COMMAND, command) as Promise<{
      ok: boolean;
      error?: string;
    }>,
  onStatusUpdate: (cb) => createListener<ConnectionStatus>(IPC_CHANNELS.STATUS_UPDATE, cb),
  onChampSelectUpdate: (cb) =>
    createListener<ChampSelectState | null>(IPC_CHANNELS.CHAMP_SELECT_UPDATE, cb),
  onRuneBuildState: (cb) =>
    createListener<RuneBuildState | null>(IPC_CHANNELS.RUNE_BUILD_STATE, cb),
  onGameStateUpdate: (cb) =>
    createListener<LiveGameState | null>(IPC_CHANNELS.GAME_STATE_UPDATE, cb),
  onCoachInsight: (cb) => createListener<CoachInsight | null>(IPC_CHANNELS.COACH_INSIGHT, cb),
  onSettingsUpdate: (cb) => createListener<UserSettings>(IPC_CHANNELS.SETTINGS_UPDATE, cb),
};

contextBridge.exposeInMainWorld('verdantAPI', verdantAPI);
