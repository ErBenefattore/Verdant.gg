import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type ChampSelectState,
  type ClientCommand,
  type CoachInsight,
  type ConnectionStatus,
  type LiveGameState,
  type RuneBuildState,
  type UserSettings,
  type VerdantSnapshot,
} from '../../shared/types';
import { IPC_CHANNELS } from '../../shared/ipc';

const INITIAL_STATUS: ConnectionStatus = {
  mode: 'idle',
  lcuConnected: false,
  lcuPort: null,
  liveGameConnected: false,
  patch: '15.2.1',
  ddragonReady: false,
  geminiConfigured: false,
  geminiModel: 'gemini-4-hydrogen',
  geminiCooldownSec: 0,
  geminiLastError: null,
  mobileServerUrl: null,
  mobileLanIp: null,
  mobilePort: 3847,
  mobileQrDataUrl: null,
  mobileClientsConnected: 0,
  overlayMode: false,
  mockMode: false,
  mockScenario: 'champ-select-top',
};

export interface VerdantClientState {
  status: ConnectionStatus;
  champSelect: ChampSelectState | null;
  runeBuild: RuneBuildState | null;
  liveGame: LiveGameState | null;
  coachInsight: CoachInsight | null;
  settings: UserSettings;
  transport: 'electron' | 'websocket';
  wsConnected: boolean;
  dispatch: (cmd: ClientCommand) => Promise<{ ok: boolean; error?: string }>;
}

export function useVerdantState(): VerdantClientState {
  const isElectron = typeof window !== 'undefined' && Boolean(window.verdantAPI);

  const [status, setStatus] = useState<ConnectionStatus>(INITIAL_STATUS);
  const [champSelect, setChampSelect] = useState<ChampSelectState | null>(null);
  const [runeBuild, setRuneBuild] = useState<RuneBuildState | null>(null);
  const [liveGame, setLiveGame] = useState<LiveGameState | null>(null);
  const [coachInsight, setCoachInsight] = useState<CoachInsight | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [wsConnected, setWsConnected] = useState<boolean>(isElectron);

  const wsRef = useRef<WebSocket | null>(null);

  const applySnapshot = useCallback((snap: VerdantSnapshot) => {
    setStatus(snap.status);
    setChampSelect(snap.champSelect);
    setRuneBuild(snap.runeBuild);
    setLiveGame(snap.liveGame);
    setCoachInsight(snap.coachInsight);
    setSettings(snap.settings);
  }, []);

  useEffect(() => {
    if (isElectron && window.verdantAPI) {
      const api = window.verdantAPI;
      void api.getSnapshot().then(applySnapshot);

      const unsubs = [
        api.onStatusUpdate((s) => setStatus(s)),
        api.onChampSelectUpdate((c) => setChampSelect(c)),
        api.onRuneBuildState((r) => setRuneBuild(r)),
        api.onGameStateUpdate((g) => setLiveGame(g)),
        api.onCoachInsight((i) => setCoachInsight(i)),
        api.onSettingsUpdate((cfg) => setSettings(cfg)),
      ];
      return () => {
        for (const u of unsubs) u();
      };
    }

    // LAN Mobile / Browser WebSocket transport
    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) setWsConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as { event: string; payload: unknown };
          switch (msg.event) {
            case 'snapshot':
              applySnapshot(msg.payload as VerdantSnapshot);
              break;
            case IPC_CHANNELS.STATUS_UPDATE:
              setStatus(msg.payload as ConnectionStatus);
              break;
            case IPC_CHANNELS.CHAMP_SELECT_UPDATE:
              setChampSelect(msg.payload as ChampSelectState | null);
              break;
            case IPC_CHANNELS.RUNE_BUILD_STATE:
              setRuneBuild(msg.payload as RuneBuildState | null);
              break;
            case IPC_CHANNELS.GAME_STATE_UPDATE:
              setLiveGame(msg.payload as LiveGameState | null);
              break;
            case IPC_CHANNELS.COACH_INSIGHT:
              setCoachInsight(msg.payload as CoachInsight | null);
              break;
            case IPC_CHANNELS.SETTINGS_UPDATE:
              setSettings(msg.payload as UserSettings);
              break;
          }
        } catch {
          // Ignore invalid socket frame
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [applySnapshot, isElectron]);

  const dispatch = useCallback(
    async (cmd: ClientCommand): Promise<{ ok: boolean; error?: string }> => {
      if (isElectron && window.verdantAPI) {
        return window.verdantAPI.dispatchCommand(cmd);
      }
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ command: cmd }));
        return { ok: true };
      }
      return { ok: false, error: 'PC WebSocket disconnected' };
    },
    [isElectron]
  );

  return {
    status,
    champSelect,
    runeBuild,
    liveGame,
    coachInsight,
    settings,
    transport: isElectron ? 'electron' : 'websocket',
    wsConnected,
    dispatch,
  };
}
