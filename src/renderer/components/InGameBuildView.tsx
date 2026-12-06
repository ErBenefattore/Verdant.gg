import React from 'react';
import {
  AlertTriangle,
  Coins,
  Flame,
  HeartPulse,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Target,
} from 'lucide-react';
import { getDDragonChampionIcon, getDDragonItemIcon } from '../../shared/champions';
import type {
  ClientCommand,
  CoachInsight,
  LiveGameState,
  RuneBuildState,
} from '../../shared/types';

interface InGameBuildViewProps {
  liveGame: LiveGameState;
  runeBuild: RuneBuildState | null;
  coachInsight: CoachInsight | null;
  patch: string;
  onDispatch: (cmd: ClientCommand) => void;
}

function formatGameTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const InGameBuildView: React.FC<InGameBuildViewProps> = ({
  liveGame,
  runeBuild,
  coachInsight,
  patch,
  onDispatch,
}) => {
  const { activePlayer, enemyProfile, nextRecallPlan, recommendations, enemyTeam } = liveGame;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Hero Active Match & Next Recall Breakpoints Banner */}
      <section className="m3-card p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Player Snapshot */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={getDDragonChampionIcon(patch, activePlayer.championKey)}
                alt={activePlayer.championName}
                className="h-16 w-16 rounded-2xl border-2 border-m3-primary object-cover bg-m3-surface"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold text-m3-on-surface">
                    {activePlayer.championName}
                  </h2>
                  <span className="m3-chip bg-m3-primary-container text-m3-on-primary-container font-mono font-bold">
                    Lv {activePlayer.level}
                  </span>
                  <span className="m3-chip bg-m3-surface-high text-m3-secondary font-mono">
                    {formatGameTime(liveGame.gameTimeSec)}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-xs text-m3-on-surface-variant">
                  <span>
                    KDA:{' '}
                    <strong className="text-m3-on-surface">
                      {activePlayer.kills}/{activePlayer.deaths}/{activePlayer.assists}
                    </strong>
                  </span>
                  <span>
                    CS: <strong className="text-m3-on-surface">{activePlayer.cs}</strong>
                  </span>
                  <span>
                    AD/AP:{' '}
                    <strong className="text-m3-on-surface">
                      {activePlayer.attackDamage}/{activePlayer.abilityPower}
                    </strong>
                  </span>
                  <span>
                    AR/MR:{' '}
                    <strong className="text-m3-on-surface">
                      {activePlayer.armor}/{activePlayer.magicResist}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Current Inventory + Gold */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-m3-surface-high p-3 border border-m3-outline-variant/50">
              <div className="flex items-center gap-1.5">
                {activePlayer.items.length > 0 ? (
                  activePlayer.items.map((item, idx) => (
                    <img
                      key={`${item.id}-${idx}`}
                      src={getDDragonItemIcon(patch, item.id)}
                      alt={item.name}
                      title={item.name}
                      className="h-9 w-9 rounded-xl border border-m3-outline-variant/60 bg-m3-surface"
                    />
                  ))
                ) : (
                  <span className="text-xs text-m3-outline">No completed items yet</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 rounded-full bg-m3-tertiary-container/60 px-3.5 py-1.5 border border-m3-tertiary/50">
                <Coins className="h-4 w-4 text-m3-tertiary" />
                <span className="font-mono text-base font-extrabold text-m3-tertiary">
                  {activePlayer.currentGold}g
                </span>
              </div>
            </div>
          </div>

          {/* Botanical Gold Breakpoints & Recall Window */}
          <div className="lg:col-span-7 m3-module p-4 flex flex-col justify-between space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-m3-tertiary" />
                  <span className="text-xs font-bold uppercase tracking-wider text-m3-tertiary">
                    Gold Thresholds & Recall Window
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-extrabold text-m3-on-surface">
                  {nextRecallPlan.headline}
                </h3>
                <p className="text-xs text-m3-on-surface-variant">{nextRecallPlan.subtext}</p>
              </div>
              {runeBuild && (
                <div className="flex items-center gap-1">
                  {runeBuild.presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onDispatch({ type: 'select-rune-preset', index: p.index })
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                        p.index === runeBuild.activePresetIndex
                          ? 'bg-m3-primary-container text-m3-on-primary-container border-m3-primary/50'
                          : 'bg-m3-surface-container text-m3-on-surface-variant border-m3-outline-variant/40 hover:text-m3-on-surface'
                      }`}
                      title={`Switch baseline build to: ${p.title}`}
                    >
                      #{p.index + 1} {p.playstyleTag}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {nextRecallPlan.goldBreakpoints.map((bp) => {
                const pct = Math.min(100, Math.round((bp.currentGold / Math.max(1, bp.targetGold)) * 100));
                return (
                  <div
                    key={bp.label}
                    className={`rounded-xl p-2.5 border ${
                      bp.reached
                        ? 'bg-m3-primary-container/40 border-m3-primary/50'
                        : 'bg-m3-surface-container border-m3-outline-variant/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-semibold text-m3-on-surface truncate">
                        {bp.label}
                      </span>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          bp.reached ? 'text-m3-primary' : 'text-m3-tertiary'
                        }`}
                      >
                        {bp.reached ? 'READY' : `-${bp.deltaGold}g`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-m3-surface-low">
                      <div
                        className={`h-full rounded-full ${
                          bp.reached ? 'bg-m3-primary' : 'bg-m3-tertiary'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-m3-outline">
                      <span>{bp.currentGold}g</span>
                      <span>{bp.targetGold}g</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Dynamic Build Solver + Enemy Threat Telemetry */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Live Dynamic Item Recommendations & Coach Insight */}
        <div className="xl:col-span-7 space-y-5">
          <section className="m3-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-m3-on-surface">
                  <Swords className="h-4 w-4 text-m3-primary" />
                  Dynamic Live Build Solver
                </h2>
                <p className="text-xs text-m3-on-surface-variant">
                  Anchored on your active rune baseline, dynamically pivoting for enemy items & spikes
                </p>
              </div>
              <span className="m3-chip bg-m3-surface-high text-m3-primary font-mono text-[11px]">
                2s Live Poll
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.itemId}
                  className={`rounded-2xl p-3.5 border transition-colors ${
                    rec.canAffordNow
                      ? 'bg-m3-primary-container/35 border-m3-primary/60'
                      : rec.category === 'situational-pivot'
                      ? 'bg-m3-surface-high border-m3-tertiary/40'
                      : 'bg-m3-surface-high border-m3-outline-variant/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={getDDragonItemIcon(patch, rec.itemId)}
                      alt={rec.name}
                      className="h-12 w-12 rounded-xl border border-m3-outline-variant/60 bg-m3-surface shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-m3-on-surface truncate">
                          {idx === 0 ? '★ ' : ''}
                          {rec.name}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold shrink-0 ${
                            rec.canAffordNow
                              ? 'bg-m3-primary text-m3-on-primary'
                              : 'bg-m3-surface-container text-m3-tertiary'
                          }`}
                        >
                          {rec.canAffordNow ? 'BUY NOW' : `${rec.goldCost}g`}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-m3-on-surface-variant leading-snug">
                        {rec.reason}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                          {rec.counterTags.map((tag) => (
                            <span
                              key={`${rec.itemId}-${tag}`}
                              className="rounded-full bg-m3-surface-container px-2 py-0.5 text-[10px] font-medium text-m3-secondary"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono text-[10px] text-m3-outline">
                          Score {rec.score}
                          {!rec.canAffordNow ? ` · Need ${rec.remainingGold}g` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Event-Driven Coach Insight */}
          {coachInsight && (
            <section className="m3-card-low p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-m3-primary" />
                  <span className="text-xs font-bold uppercase tracking-wider text-m3-primary">
                    {coachInsight.source === 'gemini'
                      ? `Gemini Live Coach (${coachInsight.modelUsed ?? 'AI'})`
                      : 'Deterministic Recall Coach'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'request-coach-refresh' })}
                  className="m3-btn-outlined px-2.5 py-1 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Analyze Now
                </button>
              </div>
              <h3 className="text-base font-bold text-m3-on-surface">
                {coachInsight.headline}
              </h3>
              <p className="text-xs text-m3-on-surface-variant">{coachInsight.summary}</p>
              {coachInsight.keyPoints.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {coachInsight.keyPoints.map((pt, i) => (
                    <li
                      key={`live-kp-${i}`}
                      className="flex items-start gap-2 text-xs text-m3-on-surface"
                    >
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-tertiary" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* Right: Enemy Team Threat Matrix & Stat Telemetry */}
        <section className="xl:col-span-5 m3-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-m3-on-surface">
              <AlertTriangle className="h-4 w-4 text-m3-error" />
              Enemy Threat Telemetry
            </h2>
            <span className="m3-chip bg-m3-error-container/70 text-m3-error font-mono text-[11px]">
              {enemyProfile.highPriorityThreats.length} High Threat
            </span>
          </div>

          {/* Aggregate Enemy Profile Bars */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="m3-module p-3">
              <div className="flex items-center justify-between text-[11px] text-m3-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3 text-m3-secondary" />
                  Avg Armor / MR
                </span>
              </div>
              <div className="mt-1 font-mono text-base font-bold text-m3-on-surface">
                {enemyProfile.avgArmor} AR · {enemyProfile.avgMr} MR
              </div>
            </div>

            <div className="m3-module p-3">
              <div className="flex items-center justify-between text-[11px] text-m3-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <HeartPulse className="h-3 w-3 text-m3-error" />
                  Heal / Shield Index
                </span>
              </div>
              <div className="mt-1 font-mono text-base font-bold text-m3-on-surface">
                <span className={enemyProfile.healingThreat >= 42 ? 'text-m3-error' : ''}>
                  {enemyProfile.healingThreat}
                </span>
                <span className="text-m3-outline"> / </span>
                <span className={enemyProfile.shieldingThreat >= 45 ? 'text-m3-tertiary' : ''}>
                  {enemyProfile.shieldingThreat}
                </span>
              </div>
            </div>
          </div>

          {/* Enemy AD / AP Split Bar */}
          <div className="m3-module p-3 space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-m3-tertiary">
                AD Threat {Math.round(enemyProfile.adThreatRatio * 100)}%
              </span>
              <span className="text-m3-primary">
                AP Threat {Math.round(enemyProfile.apThreatRatio * 100)}%
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-m3-surface-container">
              <div
                className="bg-m3-tertiary"
                style={{ width: `${Math.round(enemyProfile.adThreatRatio * 100)}%` }}
              />
              <div
                className="bg-m3-primary"
                style={{ width: `${Math.round(enemyProfile.apThreatRatio * 100)}%` }}
              />
            </div>
          </div>

          {/* Enemy Roster Items & Threat Cards */}
          <div className="space-y-2.5">
            {enemyTeam.map((enemy) => {
              const isHigh = enemy.threatLevel === 'high';
              return (
                <div
                  key={enemy.championName}
                  className={`rounded-2xl p-3 border ${
                    isHigh
                      ? 'bg-m3-error-container/30 border-m3-error/50'
                      : 'bg-m3-surface-high border-m3-outline-variant/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getDDragonChampionIcon(patch, enemy.championKey)}
                        alt={enemy.championName}
                        className="h-10 w-10 rounded-xl border border-m3-outline-variant/60 object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-m3-on-surface">
                            {enemy.championName}
                          </span>
                          <span className="font-mono text-[11px] text-m3-on-surface-variant">
                            Lv {enemy.level}
                          </span>
                          {isHigh && (
                            <span className="rounded-full bg-m3-error-container px-2 py-0.5 text-[10px] font-bold text-m3-error">
                              HIGH THREAT
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-m3-outline">
                          {enemy.kills}/{enemy.deaths}/{enemy.assists} · {enemy.cs} CS ·{' '}
                          {enemy.armorEst} AR / {enemy.mrEst} MR
                        </div>
                      </div>
                    </div>

                    {/* Enemy Purchased Items */}
                    <div className="flex items-center gap-1">
                      {enemy.items.slice(0, 5).map((item, idx) => (
                        <img
                          key={`${enemy.championName}-${item.id}-${idx}`}
                          src={getDDragonItemIcon(patch, item.id)}
                          alt={item.name}
                          title={item.name}
                          className="h-7 w-7 rounded-lg border border-m3-outline-variant/60 bg-m3-surface"
                        />
                      ))}
                    </div>
                  </div>

                  {enemy.threatTags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {enemy.threatTags.map((tag) => (
                        <span
                          key={`${enemy.championName}-${tag}`}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            isHigh
                              ? 'bg-m3-error-container/80 text-m3-error'
                              : 'bg-m3-surface-container text-m3-secondary'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
