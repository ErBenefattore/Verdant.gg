import React, { useState } from 'react';
import { Check, Copy, Plus, QrCode, Smartphone, Trash2, X } from 'lucide-react';
import { DEFAULT_CHAMPION_POOL, type ClientCommand, type ConnectionStatus, type UserSettings } from '../../shared/types';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="m3-card w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-m3-primary-container text-m3-primary">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-m3-on-surface">
                LAN Mobile Second-Screen
              </h3>
              <p className="text-xs text-m3-on-surface-variant">
                Zero cloud · Same Wi-Fi · Direct WebSocket to PC LCU
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-m3-surface-high text-m3-on-surface-variant hover:text-m3-on-surface"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center rounded-2xl bg-m3-surface-low p-5 border border-m3-outline-variant/60">
          {status.mobileQrDataUrl ? (
            <img
              src={status.mobileQrDataUrl}
              alt="Verdant.gg LAN QR Code"
              className="h-52 w-52 rounded-2xl border border-m3-primary/30"
            />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center rounded-2xl bg-m3-surface-high text-m3-outline">
              <QrCode className="h-16 w-16" />
            </div>
          )}

          <div className="mt-4 flex w-full items-center justify-between gap-2 rounded-full bg-m3-surface-high px-3.5 py-2 border border-m3-outline-variant/60">
            <code className="truncate font-mono text-xs text-m3-primary">{url}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-full bg-m3-secondary-container px-2.5 py-1 text-[11px] font-semibold text-m3-on-secondary-container"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="space-y-2 text-xs text-m3-on-surface-variant">
          <div className="flex items-center justify-between rounded-xl bg-m3-surface-high px-3.5 py-2.5">
            <span>Connected Phones</span>
            <span className="font-mono font-bold text-m3-primary">
              {status.mobileClientsConnected}
            </span>
          </div>
          <p className="leading-relaxed">
            Scan with your Android or iOS camera, then tap <strong>Add to Home Screen</strong> to install the Lush Green PWA. Your <code className="font-mono text-m3-primary">GEMINI_API_KEY</code> stays strictly on your PC.
          </p>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings;
  onDispatch: (cmd: ClientCommand) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onDispatch,
  onClose,
}) => {
  const [newChamp, setNewChamp] = useState('');

  if (!open) return null;

  const addChamp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChamp.trim();
    if (!cleaned) return;
    if (!settings.championPool.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      onDispatch({
        type: 'update-settings',
        patch: { championPool: [...settings.championPool, cleaned] },
      });
    }
    setNewChamp('');
  };

  const removeChamp = (champ: string) => {
    const next = settings.championPool.filter((c) => c !== champ);
    if (next.length === 0) return;
    onDispatch({ type: 'update-settings', patch: { championPool: next } });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="m3-card w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-m3-on-surface">
              Verdant.gg Coach Settings
            </h3>
            <p className="text-xs text-m3-on-surface-variant">
              Personalize your champion pool, Flash slot, and LCU auto-push rules.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-m3-surface-high text-m3-on-surface-variant hover:text-m3-on-surface"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Champion Pool */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-m3-secondary">
              Core Champion Pool ({settings.championPool.length})
            </label>
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'update-settings',
                  patch: { championPool: [...DEFAULT_CHAMPION_POOL] },
                })
              }
              className="text-[11px] font-medium text-m3-primary hover:underline"
            >
              Restore Default Pool
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {settings.championPool.map((champ) => (
              <span
                key={champ}
                className="m3-chip bg-m3-surface-high text-m3-on-surface border border-m3-outline-variant/60"
              >
                {champ}
                <button
                  type="button"
                  onClick={() => removeChamp(champ)}
                  className="text-m3-outline hover:text-m3-error"
                  title={`Remove ${champ}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <form onSubmit={addChamp} className="flex gap-2">
            <input
              type="text"
              value={newChamp}
              onChange={(e) => setNewChamp(e.target.value)}
              placeholder="Add champion (e.g. Aatrox, Jax, Orianna)..."
              className="flex-1 rounded-full bg-m3-surface-low px-4 py-2 text-xs text-m3-on-surface border border-m3-outline-variant focus:border-m3-primary focus:outline-none"
            />
            <button type="submit" className="m3-btn-primary px-4 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        </div>

        {/* Flash Key Preference */}
        <div className="m3-module p-3.5 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-m3-on-surface">Preferred Flash Slot</div>
            <div className="text-[11px] text-m3-on-surface-variant">
              Auto-pushed summoners always place Flash on your preferred key
            </div>
          </div>
          <div className="flex rounded-full bg-m3-surface-container p-1 border border-m3-outline-variant/60">
            {(['D', 'F'] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() =>
                  onDispatch({ type: 'update-settings', patch: { preferredFlashSlot: slot } })
                }
                className={`rounded-full px-3.5 py-1 text-xs font-bold font-mono transition-colors ${
                  settings.preferredFlashSlot === slot
                    ? 'bg-m3-primary text-m3-on-primary'
                    : 'text-m3-on-surface-variant hover:text-m3-on-surface'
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
                label: 'Auto-Push Single-Slot [LushCoach] Rune Page',
                desc: 'Replaces your single managed rune slot cleanly without clutter',
              },
              {
                key: 'autoPushSummoners',
                label: 'Auto-Push Optimal Summoner Spells',
                desc: 'Pushes role & matchup summoners to Champ Select automatically',
              },
              {
                key: 'autoPushItemSet',
                label: 'Auto-Sync Paired Generic Item Set',
                desc: 'Writes the active preset build to League item sets when supported',
              },
              {
                key: 'geminiEnabled',
                label: 'Event-Driven Gemini AI Refinements',
                desc: 'Refines votes on lock-in & recalls (>=45s cooldown, silent fallback)',
              },
            ] as const
          ).map((item) => {
            const checked = settings[item.key];
            return (
              <label
                key={item.key}
                className="m3-module flex items-center justify-between gap-3 p-3.5 cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-m3-on-surface">{item.label}</div>
                  <div className="text-[11px] text-m3-on-surface-variant">{item.desc}</div>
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
                  className="h-4 w-4 accent-[#7EDA9E] cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
