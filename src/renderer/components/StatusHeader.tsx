import React from 'react';
import {
  CheckCircle2,
  Cpu,
  FlaskConical,
  Layers,
  QrCode,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type { ConnectionStatus, RuneBuildState } from '../../shared/types';

interface StatusHeaderProps {
  status: ConnectionStatus;
  runeBuild: RuneBuildState | null;
  onToggleMock: () => void;
  onToggleOverlay: () => void;
  onOpenQr: () => void;
  onOpenSettings: () => void;
}

export const StatusHeader: React.FC<StatusHeaderProps> = ({
  status,
  runeBuild,
  onToggleMock,
  onToggleOverlay,
  onOpenQr,
  onOpenSettings,
}) => {
  const runeStatus = runeBuild?.pushStatus.runePageStatus ?? 'idle';
  const summStatus = runeBuild?.pushStatus.summonersStatus ?? 'idle';

  const runeReplaced = runeStatus === 'replaced' || runeStatus === 'created' || runeStatus === 'mock-pushed';
  const summsPushed = summStatus === 'pushed' || summStatus === 'mock-pushed';

  return (
    <header className="sticky top-0 z-30 border-b border-m3-outline-variant/60 bg-m3-surface/95 backdrop-blur-md px-5 py-3">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <img
            src="./icon-192.png"
            alt="Verdant.gg"
            className="h-10 w-10 rounded-2xl border border-m3-primary/40 shadow-sm object-cover"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight text-m3-on-surface">
                Verdant.gg
              </h1>
              <span className="m3-chip bg-m3-surface-high text-m3-secondary border border-m3-outline-variant/60 font-mono text-[11px]">
                Patch {status.patch}
              </span>
            </div>
            <p className="text-[11px] text-m3-on-surface-variant">
              Zero-GPU M3 Draft, Single-Slot Rune & Dynamic Item Coach
            </p>
          </div>
        </div>

        {/* Status Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {/* LCU Client Chip */}
          <span
            className={`m3-chip border ${
              status.lcuConnected
                ? 'bg-m3-primary-container/70 text-m3-on-primary-container border-m3-primary/40'
                : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${status.lcuConnected ? 'text-m3-primary animate-pulse' : 'text-m3-outline'}`} />
            LCU Client: {status.lcuConnected ? 'Live' : 'Standby'}
          </span>

          {/* Live Game Chip */}
          <span
            className={`m3-chip border ${
              status.liveGameConnected || (status.mockMode && status.mode === 'in-game')
                ? 'bg-m3-primary-container/70 text-m3-on-primary-container border-m3-primary/40'
                : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Live Game: {status.liveGameConnected ? 'Active' : status.mockMode && status.mode === 'in-game' ? 'Mock' : 'Idle'}
          </span>

          {/* Gemini Chip */}
          <span
            className={`m3-chip border ${
              status.geminiConfigured
                ? 'bg-m3-secondary-container/70 text-m3-on-secondary-container border-m3-secondary/30'
                : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
            }`}
            title={status.geminiLastError ?? `Model: ${status.geminiModel}`}
          >
            <Sparkles className="h-3.5 w-3.5 text-m3-primary" />
            Gemini: {status.geminiConfigured ? 'Ready' : 'Offline Mode'}
          </span>

          {/* Rune Page Replaced Status Chip */}
          {runeBuild && (
            <span
              className={`m3-chip border ${
                runeReplaced
                  ? 'bg-m3-primary-container text-m3-on-primary-container border-m3-primary/50'
                  : runeStatus === 'failed'
                  ? 'bg-m3-error-container text-m3-error border-m3-error/40'
                  : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
              }`}
              title={runeBuild.pushStatus.runePageMessage}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {runeReplaced ? 'Rune Page Replaced' : runeStatus === 'failed' ? 'Rune Push Failed' : 'Rune Ready'}
            </span>
          )}

          {/* Summoners Pushed Status Chip */}
          {runeBuild && (
            <span
              className={`m3-chip border ${
                summsPushed
                  ? 'bg-m3-primary-container/80 text-m3-on-primary-container border-m3-primary/40'
                  : summStatus === 'locked-or-restricted'
                  ? 'bg-m3-tertiary-container/80 text-m3-tertiary border-m3-tertiary/40'
                  : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
              }`}
              title={runeBuild.pushStatus.summonersMessage}
            >
              <Zap className="h-3.5 w-3.5" />
              {summsPushed
                ? 'Summs Pushed'
                : summStatus === 'locked-or-restricted'
                ? 'Summs Restricted'
                : 'Summs Ready'}
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQr}
            className="m3-btn-tonal px-3 py-1.5 text-xs"
            title="Pair Phone Second-Screen via LAN QR Code"
          >
            <QrCode className="h-3.5 w-3.5 text-m3-primary" />
            Phone QR
            {status.mobileClientsConnected > 0 && (
              <span className="ml-0.5 rounded-full bg-m3-primary px-1.5 py-0.2 text-[10px] font-bold text-m3-on-primary font-mono">
                {status.mobileClientsConnected}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMock}
            className={`m3-chip px-3 py-1.5 text-xs font-semibold cursor-pointer border ${
              status.mockMode
                ? 'bg-m3-tertiary-container text-m3-on-tertiary-container border-m3-tertiary/60'
                : 'bg-m3-surface-high text-m3-on-surface border-m3-outline-variant hover:bg-m3-surface-highest'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Mock Match State
          </button>

          <button
            type="button"
            onClick={onToggleOverlay}
            className="m3-btn-outlined px-3 py-1.5 text-xs"
            title="Toggle Borderless Always-On-Top Overlay (Ctrl+Shift+O)"
          >
            <Layers className="h-3.5 w-3.5 text-m3-secondary" />
            Overlay
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-m3-surface-high border border-m3-outline-variant/60 text-m3-on-surface-variant hover:text-m3-on-surface hover:bg-m3-surface-highest transition-colors"
            title="Settings & Champion Pool"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Zero-GPU micro-badge strip */}
      <div className="mx-auto mt-1.5 flex max-w-[1440px] items-center justify-between text-[11px] text-m3-outline">
        <span className="inline-flex items-center gap-1.5">
          <Cpu className="h-3 w-3 text-m3-primary/80" />
          CPU-rendered · Zero GPU contention · Overlay shortcut{' '}
          <kbd className="rounded bg-m3-surface-high px-1.5 py-0.5 font-mono text-[10px] text-m3-on-surface-variant">
            Ctrl+Shift+O
          </kbd>
        </span>
        {status.mobileServerUrl && (
          <span className="font-mono text-[11px] text-m3-secondary/90">
            LAN Bridge: {status.mobileServerUrl}
          </span>
        )}
      </div>
    </header>
  );
};
