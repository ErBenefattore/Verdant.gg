import React from 'react';
import {
  AlertTriangle,
  Coins,
  Crown,
  Maximize2,
  ShieldCheck,
  Swords,
} from 'lucide-react';
import { getDDragonChampionIcon, getDDragonItemIcon } from '../../shared/champions';
import type {
  ChampSelectState,
  ClientCommand,
  ConnectionStatus,
  LiveGameState,
  RuneBuildState,
} from '../../shared/types';

interface OverlayHudProps {
  status: ConnectionStatus;
  champSelect: ChampSelectState | null;
  runeBuild: RuneBuildState | null;
  liveGame: LiveGameState | null;
  onDispatch: (cmd: ClientCommand) => void;
}

export const OverlayHud: React.FC<OverlayHudProps> = ({
  status,
  champSelect,
  runeBuild,
  liveGame,
  onDispatch,
}) => {
  const patch = status.patch;

  return (
    <div className="h-screen flex flex-col bg-m3-surface text-m3-on-surface border border-m3-primary/40 overflow-hidden">
      {/* Draggable Compact Overlay Header */}
      <div className="drag-region flex items-center justify-between px-3.5 py-2.5 bg-m3-surface-container border-b border-m3-outline-variant/60">
        <div className="flex items-center gap-2">
          <img
            src="./icon-192.png"
            alt="Verdant.gg"
            className="h-4 w-4 rounded object-cover"
          />
          <span className="text-xs font-extrabold tracking-tight">Verdant Overlay</span>
          <span className="rounded-full bg-m3-primary-container px-2 py-0.5 font-mono text-[10px] text-m3-on-primary-container">
            {status.mode.toUpperCase()}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onDispatch({ type: 'toggle-overlay' })}
          className="no-drag flex items-center gap-1 rounded-full bg-m3-surface-high px-2.5 py-1 text-[10px] font-semibold text-m3-on-surface hover:bg-m3-surface-highest"
          title="Return to Desktop Window (Ctrl+Shift+O)"
        >
          <Maximize2 className="h-3 w-3" />
          Desktop
        </button>
      </div>

      {/* Scrollable Overlay Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {liveGame?.active && (
          <>
            <div className="rounded-2xl bg-m3-surface-container p-3 border border-m3-tertiary/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-m3-tertiary flex items-center gap-1.5">
                  <Coins className="h-3.5 w-3.5" />
                  {liveGame.activePlayer.currentGold}g · Recall Plan
                </span>
                <span className="font-mono text-[11px] text-m3-on-surface-variant">
                  {liveGame.activePlayer.kills}/{liveGame.activePlayer.deaths}/
                  {liveGame.activePlayer.assists}
                </span>
              </div>
              <div className="text-xs font-bold text-m3-on-surface">
                {liveGame.nextRecallPlan.headline}
              </div>
              <p className="text-[11px] text-m3-on-surface-variant">
                {liveGame.nextRecallPlan.subtext}
              </p>
            </div>

            <div className="space-y-1.5">
              {liveGame.recommendations.slice(0, 4).map((rec) => (
                <div
                  key={rec.itemId}
                  className={`rounded-xl p-2.5 border flex items-center gap-2.5 ${
                    rec.canAffordNow
                      ? 'bg-m3-primary-container/40 border-m3-primary/50'
                      : 'bg-m3-surface-high border-m3-outline-variant/50'
                  }`}
                >
                  <img
                    src={getDDragonItemIcon(patch, rec.itemId)}
                    alt={rec.name}
                    className="h-8 w-8 rounded-lg shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{rec.name}</span>
                      <span className="font-mono text-[10px] font-bold text-m3-tertiary">
                        {rec.canAffordNow ? 'BUY' : `-${rec.remainingGold}g`}
                      </span>
                    </div>
                    <div className="text-[10px] text-m3-on-surface-variant truncate">
                      {rec.reason}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {liveGame.enemyProfile.highPriorityThreats.length > 0 && (
              <div className="rounded-xl bg-m3-error-container/35 border border-m3-error/50 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-m3-error">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  High Priority Enemy Threat
                </div>
                {liveGame.enemyProfile.highPriorityThreats.slice(0, 2).map((t) => (
                  <div
                    key={t.championName}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span className="font-semibold">{t.championName}</span>
                    <span className="font-mono text-m3-error">
                      {t.kills}/{t.deaths}/{t.assists}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {champSelect?.active && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-m3-primary">
                <Crown className="h-3.5 w-3.5" />
                Top Draft Votes ({champSelect.localRole})
              </div>
              {champSelect.votes.slice(0, 5).map((cand) => (
                <div
                  key={cand.championName}
                  className="rounded-xl bg-m3-surface-high p-2 border border-m3-outline-variant/50 flex items-center gap-2"
                >
                  <img
                    src={getDDragonChampionIcon(patch, cand.championKey)}
                    alt={cand.championName}
                    className="h-8 w-8 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold truncate">{cand.championName}</span>
                      <span className="font-mono text-xs font-bold text-m3-primary">
                        {cand.score.toFixed(1)}
                      </span>
                    </div>
                    <div className="text-[10px] text-m3-on-surface-variant truncate">
                      {cand.reason}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {runeBuild && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-m3-secondary">
                  <Swords className="h-3.5 w-3.5" />
                  Quick Push Preset ({runeBuild.championName})
                </div>
                {runeBuild.presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'select-rune-preset',
                        index: p.index,
                        forcePush: true,
                      })
                    }
                    className={`w-full text-left rounded-xl p-2 border text-xs transition-colors ${
                      p.index === runeBuild.activePresetIndex
                        ? 'bg-m3-primary-container/50 border-m3-primary text-m3-on-primary-container'
                        : 'bg-m3-surface-high border-m3-outline-variant/50 text-m3-on-surface'
                    }`}
                  >
                    <div className="font-bold">
                      #{p.index + 1} {p.title}
                    </div>
                    <div className="text-[10px] opacity-85">
                      {p.runes.perkNames[0]} · {p.summoners.spell1.name}/{p.summoners.spell2.name}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {!champSelect?.active && !liveGame?.active && (
          <div className="rounded-2xl bg-m3-surface-container p-5 text-center space-y-2 border border-m3-outline-variant/50">
            <ShieldCheck className="mx-auto h-7 w-7 text-m3-primary" />
            <div className="text-xs font-bold">Standby Overlay</div>
            <p className="text-[11px] text-m3-on-surface-variant">
              Auto-activates in Champ Select or Live Match. Press Ctrl+Shift+O to switch back.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
