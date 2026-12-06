import React, { useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  KeyRound,
  Layers,
  Move,
  QrCode,
  RotateCcw,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react';
import type { ClientCommand, ConnectionStatus, UserSettings } from '../../shared/types';

interface QrModalProps {
  open: boolean;
  status: ConnectionStatus;
  onClose: () => void;
}

export const QrPairingModal: React.FC<QrModalProps> = ({ open, status, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const url = status.mobileServerUrl ?? `http://127.0.0.1:${status.mobilePort}/mobile`;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="v-panel w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-v-elevated border border-v-border text-v-accent">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-v-text">LAN Mobile Second-Screen</h3>
              <p className="text-[11px] text-v-muted">
                Same Wi-Fi · Direct WebSocket to your PC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center rounded-md bg-v-card p-4 border border-v-border">
          {status.mobileQrDataUrl ? (
            <img
              src={status.mobileQrDataUrl}
              alt="Verdant.gg LAN QR Code"
              className="h-48 w-48 rounded border border-v-border"
            />
          ) : (
            <div className="flex h-48 w-48 items-center justify-center rounded bg-v-elevated text-v-dim">
              <QrCode className="h-14 w-14" />
            </div>
          )}

          <div className="mt-3 flex w-full items-center justify-between gap-2 rounded bg-v-bg px-3 py-1.5 border border-v-border">
            <code className="truncate font-mono text-[11px] text-v-accent">{url}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="v-btn-ghost py-1 px-2 text-[11px]"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded bg-v-card border border-v-border px-3 py-2 text-xs text-v-muted">
          <span>Connected Phones</span>
          <span className="font-mono font-bold text-v-accent">
            {status.mobileClientsConnected}
          </span>
        </div>
      </div>
    </div>
  );
};

import type { CommandResult } from '../../shared/ipc';

interface SettingsModalProps {
  open: boolean;
  status: ConnectionStatus;
  settings: UserSettings;
  onDispatch: <T = unknown>(cmd: ClientCommand) => Promise<CommandResult<T>> | void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  status,
  settings,
  onDispatch,
  onClose,
}) => {
  const [geminiKey, setGeminiKey] = useState(settings.geminiApiKey ?? '');
  const [riotKey, setRiotKey] = useState(settings.riotApiKey ?? '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [testState, setTestState] = useState<{ testing: boolean; message: string | null; ok?: boolean }>({
    testing: false,
    message: null,
  });

  if (!open) return null;

  const gpuRestartNeeded = settings.hardwareAcceleration !== status.hardwareAccelerationActive;

  const saveApiKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    await onDispatch({
      type: 'update-settings',
      patch: {
        geminiApiKey: geminiKey.trim(),
        riotApiKey: riotKey.trim(),
      },
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleTestGemini = async () => {
    setTestState({ testing: true, message: 'Testing live Gemini connection...' });
    await onDispatch({
      type: 'update-settings',
      patch: { geminiApiKey: geminiKey.trim() },
    });
    const res = await onDispatch<{ model?: string }>({ type: 'test-gemini-connection' });
    if (res && res.ok) {
      setTestState({
        testing: false,
        ok: true,
        message: `Connected! Active model: ${res.data?.model ?? 'Gemini'}`,
      });
    } else {
      setTestState({
        testing: false,
        ok: false,
        message: res?.error ?? status.geminiLastError ?? 'Connection failed — check API key.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="v-panel w-full max-w-lg p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-v-border pb-3">
          <div>
            <h3 className="text-sm font-bold text-v-text">Verdant.gg Settings</h3>
            <p className="text-[11px] text-v-muted">
              GPU performance, live Gemini & Riot API keys, and LCU auto-push rules.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Reworked In-Game HUD Overlay Settings */}
        <div className="v-card p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-v-text">
              <Layers className="h-4 w-4 text-v-accent" />
              In-Game HUD Overlay
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onDispatch({ type: 'set-overlay-edit-mode', enabled: true });
                  onClose();
                }}
                className="v-btn-accent py-1 px-2.5 text-[11px]"
              >
                <Move className="h-3 w-3" />
                Edit Layout (Ctrl+Shift+O)
              </button>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'reset-overlay-positions' })}
                className="v-btn-ghost py-1 px-2 text-[11px]"
                title="Reset all overlay widget positions"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {(
              [
                {
                  key: 'enabled',
                  label: 'Enable Transparent In-Game Overlay',
                  desc: 'Auto-launches click-through overlay when a League match starts',
                },
                {
                  key: 'mapTimers',
                  label: 'Map Timers (Always on Minimap)',
                  desc: 'Clean respawn numbers directly over every jungle camp on the minimap',
                },
                {
                  key: 'teamGoldTracker',
                  label: 'Team Gold Tracker (TAB Only · Movable)',
                  desc: 'Shows lane-by-lane & total item gold diff only while holding TAB',
                },
                {
                  key: 'monsterBuffTimer',
                  label: 'Baron & Elder Buff Timer (Auto-Active)',
                  desc: 'Only appears while a team holds Baron/Elder; dimmed when not holding TAB',
                },
                {
                  key: 'damageTracker',
                  label: 'Damage Tracker (TAB Only · Movable)',
                  desc: 'Physical / Magic / True damage taken & dealt, visible only while holding TAB',
                },
                {
                  key: 'ultimateTimers',
                  label: 'Ally Ultimate Timers (Movable)',
                  desc: 'Countdown seconds or ready indicator over ally champion portraits',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 rounded bg-v-panel border border-v-border px-3 py-2 cursor-pointer"
              >
                <div>
                  <div className="text-xs font-medium text-v-text">{item.label}</div>
                  <div className="text-[10px] text-v-muted">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.overlay[item.key]}
                  onChange={(e) =>
                    onDispatch({
                      type: 'update-overlay-settings',
                      patch: { [item.key]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#14B8A6] cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>

          {/* Minimap Size Calibration */}
          <div className="rounded bg-v-panel border border-v-border px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-v-muted">Minimap Timer Box Size</span>
              <span className="font-mono text-v-accent">{settings.overlay.minimapSizePx}px</span>
            </div>
            <input
              type="range"
              min={170}
              max={360}
              step={5}
              value={settings.overlay.minimapSizePx}
              onChange={(e) =>
                onDispatch({
                  type: 'update-overlay-settings',
                  patch: { minimapSizePx: Number(e.target.value) },
                })
              }
              className="w-full accent-[#14B8A6]"
            />
          </div>
        </div>

        {/* GPU Hardware Acceleration Option */}
        <div className="v-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Cpu className="h-4 w-4 text-v-accent mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-v-text">
                  GPU Hardware Acceleration
                </div>
                <div className="text-[11px] text-v-muted">
                  League is CPU-bound. Enabling GPU acceleration offloads Verdant UI rendering to your GPU so League keeps CPU headroom.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.hardwareAcceleration}
              onChange={(e) =>
                onDispatch({
                  type: 'update-settings',
                  patch: { hardwareAcceleration: e.target.checked },
                })
              }
              className="h-4 w-4 accent-[#14B8A6] cursor-pointer shrink-0"
            />
          </div>

          {gpuRestartNeeded && (
            <div className="flex items-center justify-between rounded bg-v-accent/10 border border-v-accent/40 px-3 py-2 text-[11px]">
              <span className="text-v-accent">Restart required to apply GPU rendering mode.</span>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'restart-app' })}
                className="v-btn-accent py-1 px-2.5 text-[11px]"
              >
                <RotateCw className="h-3 w-3" />
                Restart Now
              </button>
            </div>
          )}
        </div>

        {/* Live Online API Keys (Gemini + Riot) */}
        <form onSubmit={saveApiKeys} className="v-card p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-v-text">
            <KeyRound className="h-3.5 w-3.5 text-v-accent" />
            Online AI & Riot API Keys (Stored Locally on PC)
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-v-muted">Gemini API Key (Live Patch Search AI)</label>
              <span className="font-mono text-[10px] text-v-accent">
                {status.geminiConfigured ? 'ACTIVE' : 'NOT SET'}
              </span>
            </div>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIza... (or set GEMINI_API_KEY in .env)"
              className="v-input w-full font-mono"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-v-muted">
                Riot API Key (Optional — LCU Auto-Login works without a key)
              </label>
              <span className="font-mono text-[10px] text-v-muted">
                {status.riotApiConfigured ? 'ACTIVE' : 'OPTIONAL'}
              </span>
            </div>
            <input
              type="password"
              value={riotKey}
              onChange={(e) => setRiotKey(e.target.value)}
              placeholder="RGAPI-... (for searching any Riot ID when League is closed)"
              className="v-input w-full font-mono"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-v-muted">Gemini Model Routing</label>
              <span className="font-mono text-[10px] text-v-muted">{status.geminiModel}</span>
            </div>
            <select
              value={settings.geminiModelPreference}
              onChange={(e) =>
                onDispatch({
                  type: 'update-settings',
                  patch: {
                    geminiModelPreference: e.target.value as UserSettings['geminiModelPreference'],
                  },
                })
              }
              className="v-input w-full"
            >
              <option value="auto">
                Auto Smart Cascade (Recommended — Best Quality + Zero-Limit Failover)
              </option>
              <option value="gemini-4-hydrogen">
                Gemini 4 Hydrogen (Frontier Quality)
              </option>
              <option value="gemini-3.5-flash-lite">
                Gemini 3.5 Flash-Lite (Fastest & Highest Free Quota)
              </option>
              <option value="gemini-3.1-flash-lite">
                Gemini 3.1 Flash-Lite (Ultra-Light High Quota)
              </option>
            </select>
          </div>

          {(testState.message || status.geminiLastError) && (
            <div
              className={`rounded border px-2.5 py-1.5 text-[11px] font-mono ${
                testState.ok
                  ? 'border-v-accent/40 bg-v-accent/10 text-v-accent'
                  : 'border-v-loss/40 bg-v-loss/10 text-red-300'
              }`}
            >
              {testState.message ?? status.geminiLastError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleTestGemini()}
              disabled={testState.testing || !geminiKey.trim()}
              className="v-btn-ghost"
            >
              {testState.testing ? 'Testing...' : 'Test Gemini Connection'}
            </button>
            <button type="submit" className="v-btn-accent">
              {savedNotice ? <Check className="h-3.5 w-3.5" /> : null}
              {savedNotice ? 'Keys Saved' : 'Save API Keys'}
            </button>
          </div>
        </form>

        {/* Flash Key Preference */}
        <div className="v-card p-3.5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-v-text">Preferred Flash Slot</div>
            <div className="text-[11px] text-v-muted">
              Auto-pushed summoners always place Flash on your chosen key
            </div>
          </div>
          <div className="flex rounded bg-v-bg p-0.5 border border-v-border">
            {(['D', 'F'] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() =>
                  onDispatch({ type: 'update-settings', patch: { preferredFlashSlot: slot } })
                }
                className={`rounded px-3 py-1 text-xs font-bold font-mono transition-colors ${
                  settings.preferredFlashSlot === slot
                    ? 'bg-v-accent text-[#042f2e]'
                    : 'text-v-muted hover:text-v-text'
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>

        {/* LCU Automation Toggles */}
        <div className="space-y-2">
          {(
            [
              {
                key: 'autoPushRunes',
                label: 'Auto-Push Single-Slot Rune Page',
                desc: 'Replaces your single managed rune slot cleanly without clutter',
              },
              {
                key: 'autoPushSummoners',
                label: 'Auto-Push Optimal Summoner Spells',
                desc: 'Pushes role & matchup summoners to Champ Select automatically',
              },
              {
                key: 'autoPushItemSet',
                label: 'Auto-Sync Paired Item Set',
                desc: 'Writes the active preset build to League item sets when supported',
              },
              {
                key: 'geminiEnabled',
                label: 'Live Online Gemini Meta & Build Coaching',
                desc: 'Queries current-patch statistics & community reports via Google Search',
              },
            ] as const
          ).map((item) => {
            const checked = settings[item.key];
            return (
              <label
                key={item.key}
                className="v-card flex items-center justify-between gap-3 p-3 cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-v-text">{item.label}</div>
                  <div className="text-[11px] text-v-muted">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) =>
                    onDispatch({
                      type: 'update-settings',
                      patch: { [item.key]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#14B8A6] cursor-pointer shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
