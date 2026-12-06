import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Crown,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { CHAMPION_META_DB, getDDragonChampionIcon } from '../../shared/champions';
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
  onDispatch: (cmd: ClientCommand) => void;
}

function tierBadgeClass(tier: ChampVoteCandidate['tier']): string {
  switch (tier) {
    case 'S+':
      return 'bg-v-accent text-[#042f2e]';
    case 'S':
      return 'bg-v-accent/20 text-v-accent border border-v-accent/40';
    case 'A':
      return 'bg-blue-500/15 text-blue-300 border border-blue-500/30';
    case 'B':
      return 'bg-v-gold/15 text-v-gold border border-v-gold/30';
    default:
      return 'bg-v-elevated text-v-muted border border-v-border';
  }
}

export const ChampSelectView: React.FC<ChampSelectViewProps> = ({
  champSelect,
  runeBuild,
  coachInsight,
  patch,
  onDispatch,
}) => {
  const { compSummary } = champSelect;
  const [quickSearch, setQuickSearch] = useState('');

  const bannedOrPickedIds = useMemo(() => {
    const s = new Set<number>([
      ...champSelect.bans.myTeamBans,
      ...champSelect.bans.theirTeamBans,
    ]);
    for (const m of [...champSelect.myTeam, ...champSelect.theirTeam]) {
      if (m.championId && !m.isLocalPlayer) s.add(m.championId);
    }
    return s;
  }, [champSelect]);

  const quickResults = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return [];
    return CHAMPION_META_DB.filter(
      (c) =>
        !bannedOrPickedIds.has(c.id) &&
        (c.name.toLowerCase().includes(q) || c.key.toLowerCase().includes(q))
    ).slice(0, 6);
  }, [quickSearch, bannedOrPickedIds]);

  const canHoverOrPick = champSelect.activePickActionId !== null;
  const canBan = champSelect.activeBanActionId !== null;
  const showBanPanel =
    (champSelect.isMyTurnToBan || canBan) && (champSelect.banRecommendations?.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-[1320px] space-y-4">
      {/* Turn Indicator Banner */}
      {(champSelect.isMyTurnToBan || champSelect.isMyTurnToPick) && (
        <div
          className={`rounded-lg border px-4 py-2.5 flex items-center justify-between text-xs font-semibold ${
            champSelect.isMyTurnToBan
              ? 'border-v-loss/50 bg-v-loss/10 text-red-200'
              : 'border-v-accent/50 bg-v-accent/10 text-v-accent'
          }`}
        >
          <span>
            {champSelect.isMyTurnToBan
              ? 'YOUR TURN TO BAN — Ban any champion directly from Verdant.gg below.'
              : 'YOUR TURN TO PICK — Hover or Lock In any champion directly from Verdant.gg below.'}
          </span>
          {champSelect.timeLeftInPhaseSec > 0 && (
            <span className="font-mono">{champSelect.timeLeftInPhaseSec}s</span>
          )}
        </div>
      )}

      {/* Top Draft Overview Strip */}
      <section className="v-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2">
            <span className="m3-chip bg-v-accent/15 text-v-accent border border-v-accent/30 font-semibold">
              <Users className="h-3.5 w-3.5" />
              CHAMP SELECT · {champSelect.phase}
            </span>
            <span className="m3-chip bg-v-elevated text-v-text border border-v-border font-mono">
              Role: {champSelect.localRole}
            </span>
            {champSelect.timeLeftInPhaseSec > 0 && (
              <span className="m3-chip bg-v-elevated text-v-gold border border-v-border font-mono">
                <Clock className="h-3.5 w-3.5" />
                {champSelect.timeLeftInPhaseSec}s
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <span className="m3-chip bg-v-elevated text-v-muted border border-v-border">
              Ally AD/AP: {compSummary.allyAdCount}/{compSummary.allyApCount}
            </span>
            <span className="m3-chip bg-v-elevated text-v-muted border border-v-border">
              Frontline: {compSummary.allyFrontline}
            </span>
            <span className="m3-chip bg-v-elevated text-v-gold border border-v-border">
              Enemy Tanks: {compSummary.enemyTanks}
            </span>
            <span className="m3-chip bg-v-elevated text-v-loss border border-v-border">
              Enemy Kite: {compSummary.enemyKiteThreat}
            </span>
          </div>
        </div>

        {/* Ally vs Enemy Draft Row */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="v-card p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-v-accent">BLUE / ALLY TEAM</span>
              <span className="inline-flex items-center gap-1 text-v-muted">
                <Ban className="h-3 w-3" />
                {champSelect.bans.myTeamBanNames.slice(0, 5).join(', ') || 'No bans'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {champSelect.myTeam.map((m) => (
                <div
                  key={`ally-${m.cellId}`}
                  className={`rounded-md p-2 border text-center ${
                    m.isLocalPlayer
                      ? 'bg-v-accent/10 border-v-accent/60'
                      : 'bg-v-panel border-v-border'
                  }`}
                >
                  <div className="mx-auto h-10 w-10 overflow-hidden rounded border border-v-border bg-v-bg">
                    {m.championKey ? (
                      <img
                        src={getDDragonChampionIcon(patch, m.championKey)}
                        alt={m.championName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-v-dim">
                        ?
                      </div>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[11px] font-semibold text-v-text">
                    {m.championName || 'Open'}
                  </div>
                  <div className="text-[10px] font-mono text-v-muted">
                    {m.assignedPosition.slice(0, 3)}
                    {m.isLocalPlayer ? ' · YOU' : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="v-card p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-v-loss">RED / ENEMY TEAM</span>
              <span className="inline-flex items-center gap-1 text-v-muted">
                <Ban className="h-3 w-3" />
                {champSelect.bans.theirTeamBanNames.slice(0, 5).join(', ') || 'No bans'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {champSelect.theirTeam.map((m) => (
                <div
                  key={`enemy-${m.cellId}`}
                  className="rounded-md p-2 bg-v-panel border border-v-border text-center"
                >
                  <div className="mx-auto h-10 w-10 overflow-hidden rounded border border-v-loss/30 bg-v-bg">
                    {m.championKey ? (
                      <img
                        src={getDDragonChampionIcon(patch, m.championKey)}
                        alt={m.championName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-v-dim">
                        ?
                      </div>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[11px] font-semibold text-v-text">
                    {m.championName || 'Picking'}
                  </div>
                  <div className="text-[10px] font-mono text-v-muted">
                    {m.assignedPosition.slice(0, 3)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: All-Champion Meta Recommendations + Direct Pick/Ban & Runes */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Dedicated Ban Recommendations (Ban Phase) + Click-to-Lock Pick Recommendations */}
        <section className="xl:col-span-5 space-y-4">
          {/* Separate Ban Recommendations Panel (respects ally pre-selects!) */}
          {showBanPanel && (
            <div className="v-panel p-4 space-y-3 border-v-loss/40">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-red-300">
                    <Ban className="h-4 w-4 text-v-loss" />
                    Recommended Bans (Click to Ban)
                  </h2>
                  <p className="text-[11px] text-v-muted">
                    Counters your lane & protects your team&apos;s pre-selected picks
                  </p>
                </div>
                <span className="rounded bg-v-loss/15 border border-v-loss/40 px-2 py-0.5 font-mono text-[10px] text-red-300">
                  BAN PHASE
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {champSelect.banRecommendations.map((ban) => (
                  <button
                    key={`ban-${ban.championId}`}
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'champ-select-action',
                        actionType: 'ban',
                        championId: ban.championId,
                      })
                    }
                    className="text-left rounded-md border border-v-loss/35 bg-v-loss/[0.07] hover:bg-v-loss/20 hover:border-v-loss/70 p-2.5 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <img
                      src={getDDragonChampionIcon(patch, ban.championKey)}
                      alt={ban.championName}
                      className="h-9 w-9 rounded border border-v-loss/40 object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-v-text truncate">
                          {ban.championName}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-red-300">
                          {ban.threatScore.toFixed(1)}
                        </span>
                      </div>
                      <div className="text-[10px] text-v-muted truncate">{ban.reason}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pick Recommendations Panel (Click card directly to Lock In!) */}
          <div className="v-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-v-text">
                <Crown className="h-4 w-4 text-v-accent" />
                Patch {patch} Pick Recommendations
              </h2>
              <p className="text-[11px] text-v-muted">
                {canHoverOrPick
                  ? `Click any champion card to Lock In for ${champSelect.localRole}`
                  : `Comp-aware ${champSelect.localRole} picks ranked by live meta & matchups`}
              </p>
            </div>
            <span className="rounded bg-v-elevated border border-v-border px-2 py-0.5 font-mono text-[10px] text-v-accent">
              {champSelect.votes.filter((v) => !v.isBanned && !v.isPicked).length} Open
            </span>
          </div>

          {/* Direct In-App Pick / Ban Search Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-v-dim" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Quick Pick or Ban any champion directly..."
                className="v-input w-full pl-8"
              />
            </div>

            {quickResults.length > 0 && (
              <div className="rounded-md border border-v-border bg-v-card p-2 space-y-1.5">
                {quickResults.map((c) => (
                  <div
                    key={`quick-${c.id}`}
                    className="flex items-center justify-between gap-2 px-1.5 py-1 rounded hover:bg-v-elevated"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={getDDragonChampionIcon(patch, c.key)}
                        alt={c.name}
                        className="h-6 w-6 rounded object-cover"
                      />
                      <span className="text-xs font-semibold text-v-text">{c.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {canHoverOrPick && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onDispatch({
                                type: 'champ-select-action',
                                actionType: 'hover',
                                championId: c.id,
                              })
                            }
                            className="rounded border border-v-border bg-v-panel px-2 py-0.5 text-[10px] text-v-text hover:border-v-accent"
                          >
                            Hover
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onDispatch({
                                type: 'champ-select-action',
                                actionType: 'pick',
                                championId: c.id,
                              })
                            }
                            className="rounded bg-v-accent px-2 py-0.5 text-[10px] font-bold text-[#042f2e]"
                          >
                            Lock In
                          </button>
                        </>
                      )}
                      {canBan && (
                        <button
                          type="button"
                          onClick={() =>
                            onDispatch({
                              type: 'champ-select-action',
                              actionType: 'ban',
                              championId: c.id,
                            })
                          }
                          className="rounded bg-v-loss/20 border border-v-loss/50 px-2 py-0.5 text-[10px] font-bold text-red-300 hover:bg-v-loss/30"
                        >
                          Ban
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
            {champSelect.votes.slice(0, 14).map((cand) => {
              const unavailable = cand.isBanned || cand.isPicked;
              const clickableToLock = !unavailable && cand.championId > 0 && canHoverOrPick;
              return (
                <div
                  key={cand.championName}
                  onClick={() => {
                    if (clickableToLock) {
                      onDispatch({
                        type: 'champ-select-action',
                        actionType: 'pick',
                        championId: cand.championId,
                      });
                    }
                  }}
                  title={clickableToLock ? `Click to Lock In ${cand.championName}` : undefined}
                  className={`rounded-md p-3 border transition-colors ${
                    cand.isHovered
                      ? 'bg-v-accent/10 border-v-accent/60'
                      : unavailable
                      ? 'bg-v-card/50 border-v-border/40 opacity-45'
                      : 'bg-v-card border-v-border hover:border-v-accent/60'
                  } ${clickableToLock ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={getDDragonChampionIcon(patch, cand.championKey)}
                      alt={cand.championName}
                      className="h-10 w-10 rounded border border-v-border object-cover bg-v-bg shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-xs font-bold text-v-text truncate">
                            {cand.championName}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold font-mono ${tierBadgeClass(
                              cand.tier
                            )}`}
                          >
                            {cand.tier}
                          </span>
                          {cand.metaWinRate && (
                            <span className="font-mono text-[10px] text-v-muted">
                              {cand.metaWinRate.toFixed(1)}%
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {cand.geminiDelta !== 0 && (
                            <span
                              className={`font-mono text-[10px] font-semibold ${
                                cand.geminiDelta > 0 ? 'text-v-accent' : 'text-v-loss'
                              }`}
                            >
                              {cand.geminiDelta > 0
                                ? `+${cand.geminiDelta.toFixed(1)}`
                                : cand.geminiDelta.toFixed(1)}
                            </span>
                          )}
                          <span className="rounded bg-v-elevated border border-v-border px-2 py-0.5 font-mono text-xs font-bold text-v-accent tabular-nums">
                            {cand.score.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1 text-[11px] text-v-muted line-clamp-1">{cand.reason}</p>

                      {/* Direct Hover / Lock In / Ban Action Buttons */}
                      {!unavailable && cand.championId > 0 && (canHoverOrPick || canBan) && (
                        <div className="mt-2 flex items-center gap-1.5">
                          {canHoverOrPick && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDispatch({
                                    type: 'champ-select-action',
                                    actionType: 'hover',
                                    championId: cand.championId,
                                  });
                                }}
                                className="rounded border border-v-border bg-v-elevated px-2 py-0.5 text-[10px] font-medium text-v-text hover:border-v-accent transition-colors"
                              >
                                Hover
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDispatch({
                                    type: 'champ-select-action',
                                    actionType: 'pick',
                                    championId: cand.championId,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded bg-v-accent px-2 py-0.5 text-[10px] font-bold text-[#042f2e] hover:bg-v-accent-hover transition-colors"
                              >
                                <Check className="h-3 w-3" />
                                Lock In
                              </button>
                            </>
                          )}
                          {canBan && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDispatch({
                                  type: 'champ-select-action',
                                  actionType: 'ban',
                                  championId: cand.championId,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded border border-v-loss/40 bg-v-loss/15 px-2 py-0.5 text-[10px] font-semibold text-red-300 hover:bg-v-loss/25 transition-colors"
                            >
                              <Ban className="h-2.5 w-2.5" />
                              Ban
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </section>

        {/* Right: Gemini Live Coach Insight + 3 Rune/Build Presets */}
        <div className="xl:col-span-7 space-y-4">
          {coachInsight && (
            <section className="v-panel p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-v-accent" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-v-accent">
                    {coachInsight.source === 'gemini'
                      ? `Gemini Live Patch ${patch} Coach`
                      : 'Draft Analysis'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'request-coach-refresh' })}
                  className="v-btn-ghost py-1 px-2.5 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Search Live Meta
                </button>
              </div>
              <h3 className="text-sm font-bold text-v-text">{coachInsight.headline}</h3>
              <p className="text-xs text-v-muted">{coachInsight.summary}</p>
              {coachInsight.keyPoints.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {coachInsight.keyPoints.map((pt, i) => (
                    <li key={`kp-${i}`} className="flex items-start gap-2 text-xs text-v-text">
                      <Swords className="mt-0.5 h-3.5 w-3.5 shrink-0 text-v-accent" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
              {coachInsight.groundingSources && coachInsight.groundingSources.length > 0 && (
                <div className="pt-1.5 flex flex-wrap gap-1.5">
                  {coachInsight.groundingSources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-v-elevated px-2 py-0.5 text-[10px] text-v-muted hover:text-v-accent"
                    >
                      {s.title}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {runeBuild ? (
            <RuneBuildSelector runeBuild={runeBuild} patch={patch} onDispatch={onDispatch} />
          ) : (
            <section className="v-panel p-8 text-center space-y-2">
              <ShieldAlert className="mx-auto h-7 w-7 text-v-dim" />
              <h3 className="text-sm font-bold text-v-text">Hover or Lock a Champion</h3>
              <p className="text-xs text-v-muted max-w-md mx-auto">
                Hover or lock any champion above (or in the League Client) to load 3 tailored Rune + Summoner + Build sets ready for one-click single-slot LCU push.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
