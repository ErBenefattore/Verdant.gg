import React from 'react';
import {
  Ban,
  Clock,
  Crown,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { getDDragonChampionIcon } from '../../shared/champions';
import type {
  ChampSelectState,
  ChampVoteCandidate,
  ClientCommand,
  CoachInsight,
  RuneBuildState,
} from '../../shared/types';
import { RuneBuildSelector } from './RuneBuildSelector';

interface ChampSelectViewProps {
  champSelect: ChampSelectState;
  runeBuild: RuneBuildState | null;
  coachInsight: CoachInsight | null;
  patch: string;
  mockMode: boolean;
  onDispatch: (cmd: ClientCommand) => void;
}

function tierBadgeClass(tier: ChampVoteCandidate['tier']): string {
  switch (tier) {
    case 'S+':
      return 'bg-m3-primary text-m3-on-primary';
    case 'S':
      return 'bg-m3-primary-container text-m3-on-primary-container';
    case 'A':
      return 'bg-m3-secondary-container text-m3-on-secondary-container';
    case 'B':
      return 'bg-m3-tertiary-container text-m3-on-tertiary-container';
    default:
      return 'bg-m3-surface-highest text-m3-outline';
  }
}

export const ChampSelectView: React.FC<ChampSelectViewProps> = ({
  champSelect,
  runeBuild,
  coachInsight,
  patch,
  mockMode,
  onDispatch,
}) => {
  const { compSummary } = champSelect;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Top Draft Overview Strip */}
      <section className="m3-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="m3-chip bg-m3-primary-container text-m3-on-primary-container font-bold">
              <Users className="h-3.5 w-3.5" />
              CHAMP SELECT · {champSelect.phase}
            </span>
            <span className="m3-chip bg-m3-surface-high text-m3-on-surface font-mono">
              Role: {champSelect.localRole}
            </span>
            {champSelect.timeLeftInPhaseSec > 0 && (
              <span className="m3-chip bg-m3-tertiary-container/60 text-m3-tertiary font-mono">
                <Clock className="h-3.5 w-3.5" />
                {champSelect.timeLeftInPhaseSec}s
              </span>
            )}
          </div>

          {/* Live Comp Telemetry Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <span className="m3-chip bg-m3-surface-high text-m3-secondary">
              Ally AD/AP: {compSummary.allyAdCount}/{compSummary.allyApCount}
            </span>
            <span className="m3-chip bg-m3-surface-high text-m3-secondary">
              Ally Frontline: {compSummary.allyFrontline}
            </span>
            <span className="m3-chip bg-m3-surface-high text-m3-tertiary">
              Enemy Tanks: {compSummary.enemyTanks}
            </span>
            <span className="m3-chip bg-m3-surface-high text-m3-error">
              Enemy Kite: {compSummary.enemyKiteThreat}
            </span>
          </div>
        </div>

        {/* Ally vs Enemy Draft Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* My Team */}
          <div className="m3-module p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-m3-primary">BLUE / ALLY TEAM</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-m3-outline">
                <Ban className="h-3 w-3" />
                Bans: {champSelect.bans.myTeamBanNames.slice(0, 5).join(', ') || 'None'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {champSelect.myTeam.map((m) => (
                <div
                  key={`ally-${m.cellId}`}
                  className={`rounded-xl p-2 border text-center ${
                    m.isLocalPlayer
                      ? 'bg-m3-primary-container/50 border-m3-primary'
                      : 'bg-m3-surface-container border-m3-outline-variant/50'
                  }`}
                >
                  <div className="mx-auto h-10 w-10 overflow-hidden rounded-xl bg-m3-surface-low border border-m3-outline-variant/50">
                    {m.championKey ? (
                      <img
                        src={getDDragonChampionIcon(patch, m.championKey)}
                        alt={m.championName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-m3-outline">
                        ?
                      </div>
                    )}
                  </div>
                  <div className="mt-1.5 truncate text-[11px] font-semibold text-m3-on-surface">
                    {m.championName || 'Hovering'}
                  </div>
                  <div className="text-[10px] font-mono text-m3-outline">
                    {m.assignedPosition.slice(0, 3)}
                    {m.isLocalPlayer ? ' · YOU' : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Enemy Team */}
          <div className="m3-module p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-m3-error">RED / ENEMY TEAM</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-m3-outline">
                <Ban className="h-3 w-3" />
                Bans: {champSelect.bans.theirTeamBanNames.slice(0, 5).join(', ') || 'None'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {champSelect.theirTeam.map((m) => (
                <div
                  key={`enemy-${m.cellId}`}
                  className="rounded-xl p-2 bg-m3-surface-container border border-m3-outline-variant/50 text-center"
                >
                  <div className="mx-auto h-10 w-10 overflow-hidden rounded-xl bg-m3-surface-low border border-m3-error/30">
                    {m.championKey ? (
                      <img
                        src={getDDragonChampionIcon(patch, m.championKey)}
                        alt={m.championName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-m3-outline">
                        ?
                      </div>
                    )}
                  </div>
                  <div className="mt-1.5 truncate text-[11px] font-semibold text-m3-on-surface">
                    {m.championName || 'Picking'}
                  </div>
                  <div className="text-[10px] font-mono text-m3-outline">
                    {m.assignedPosition.slice(0, 3)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: 0.1–5.0 Dynamic Voting Engine + Coach Insight & 3 Rune/Build Presets */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: 0.1–5.0 Dynamic Draft Voting List */}
        <section className="xl:col-span-5 m3-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-m3-on-surface">
                <Crown className="h-4 w-4 text-m3-primary" />
                Dynamic 0.1–5.0 Draft Votes
              </h2>
              <p className="text-xs text-m3-on-surface-variant">
                Live situational score for your core champion pool
              </p>
            </div>
            <span className="m3-chip bg-m3-surface-high text-m3-primary font-mono text-[11px]">
              {champSelect.votes.filter((v) => !v.isBanned && !v.isPicked).length} Open
            </span>
          </div>

          <div className="space-y-2">
            {champSelect.votes.map((cand) => {
              const unavailable = cand.isBanned || cand.isPicked;
              const pct = Math.round((cand.score / 5) * 100);
              return (
                <div
                  key={cand.championName}
                  onClick={() => {
                    if (mockMode && !unavailable) {
                      onDispatch({
                        type: 'mock-select-champion',
                        championName: cand.championName,
                        lockIn: false,
                      });
                    }
                  }}
                  className={`rounded-2xl p-3 border transition-all duration-150 ${
                    cand.isHovered
                      ? 'bg-m3-primary-container/45 border-m3-primary'
                      : unavailable
                      ? 'bg-m3-surface-low/60 border-m3-outline-variant/30 opacity-50'
                      : 'bg-m3-surface-high border-m3-outline-variant/50 hover:bg-m3-surface-highest'
                  } ${mockMode && !unavailable ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={getDDragonChampionIcon(patch, cand.championKey)}
                      alt={cand.championName}
                      className="h-11 w-11 rounded-xl border border-m3-outline-variant/60 object-cover bg-m3-surface"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-sm font-bold text-m3-on-surface truncate">
                            {cand.championName}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold font-mono ${tierBadgeClass(
                              cand.tier
                            )}`}
                          >
                            {cand.tier}
                          </span>
                          {cand.isHovered && (
                            <span className="rounded-full bg-m3-primary/20 px-2 py-0.5 text-[10px] font-semibold text-m3-primary">
                              Selected
                            </span>
                          )}
                        </div>

                        {/* 0.1 - 5.0 Score Badge */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {cand.geminiDelta !== 0 && (
                            <span
                              className={`font-mono text-[10px] font-semibold ${
                                cand.geminiDelta > 0 ? 'text-m3-primary' : 'text-m3-error'
                              }`}
                              title="Gemini draft refinement delta"
                            >
                              {cand.geminiDelta > 0 ? `+${cand.geminiDelta.toFixed(1)}` : cand.geminiDelta.toFixed(1)} AI
                            </span>
                          )}
                          <span className="rounded-full bg-m3-surface-container px-2.5 py-0.5 font-mono text-sm font-bold text-m3-primary border border-m3-primary/40">
                            {cand.score.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      {/* Score Progress Bar */}
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-m3-surface-container">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            cand.score >= 4.0
                              ? 'bg-m3-primary'
                              : cand.score >= 3.0
                              ? 'bg-m3-secondary'
                              : cand.score >= 2.0
                              ? 'bg-m3-tertiary'
                              : 'bg-m3-error'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <p className="mt-1.5 text-xs text-m3-on-surface-variant line-clamp-1">
                        {cand.reason}
                      </p>

                      {cand.tags.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {cand.tags.map((tag) => (
                            <span
                              key={`${cand.championName}-${tag}`}
                              className="rounded-full bg-m3-surface-container px-2 py-0.5 text-[10px] text-m3-secondary"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Coach Insight + 3 Selectable Rune / Summoner / Generic Build Presets */}
        <div className="xl:col-span-7 space-y-5">
          {/* Coach Insight Card */}
          {coachInsight && (
            <section className="m3-card-low p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-m3-primary" />
                  <span className="text-xs font-bold uppercase tracking-wider text-m3-primary">
                    {coachInsight.source === 'gemini'
                      ? `Gemini Draft Coach (${coachInsight.modelUsed ?? 'AI'})`
                      : 'Deterministic Draft Analysis'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'request-coach-refresh' })}
                  className="m3-btn-outlined px-2.5 py-1 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refine Now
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
                      key={`kp-${i}`}
                      className="flex items-start gap-2 text-xs text-m3-on-surface"
                    >
                      <Swords className="mt-0.5 h-3.5 w-3.5 shrink-0 text-m3-primary" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* 3 Playable Rune Sets + Summoners + Paired Generic Build */}
          {runeBuild ? (
            <RuneBuildSelector
              runeBuild={runeBuild}
              patch={patch}
              onDispatch={onDispatch}
            />
          ) : (
            <section className="m3-card p-8 text-center space-y-2">
              <ShieldAlert className="mx-auto h-8 w-8 text-m3-outline" />
              <h3 className="text-sm font-bold text-m3-on-surface">
                Hover or Lock a Champion
              </h3>
              <p className="text-xs text-m3-on-surface-variant max-w-md mx-auto">
                As soon as you hover or lock a pick in Champ Select, Verdant.gg generates 3 tailored Rune + Summoner + Generic Build sets ready for one-click clean single-slot LCU push.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
