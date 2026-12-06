import React, { useState } from 'react';
import {
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
} from 'lucide-react';
import { getDDragonChampionIcon } from '../../shared/champions';
import type {
  ClientCommand,
  ConnectionStatus,
  DraftSimResult,
  MetaExplorerResult,
  Role,
} from '../../shared/types';
import type { CommandResult } from '../../shared/ipc';

interface ToolsViewProps {
  status: ConnectionStatus;
  onDispatch: <T = unknown>(cmd: ClientCommand) => Promise<CommandResult<T>>;
}

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

export const ToolsView: React.FC<ToolsViewProps> = ({ status, onDispatch }) => {
  const [toolTab, setToolTab] = useState<'draft-sim' | 'meta-explorer'>('draft-sim');

  // Draft Simulator state
  const [localRole, setLocalRole] = useState<Role>('TOP');
  const [allyChamps, setAllyChamps] = useState<string[]>(['', 'Lee Sin', 'Orianna', 'Jinx', 'Thresh']);
  const [enemyChamps, setEnemyChamps] = useState<string[]>(['Aatrox', 'Sejuani', 'Syndra', "Kai'Sa", 'Nautilus']);
  const [bansInput, setBansInput] = useState('Jax, Vayne, Malphite');
  const [draftResult, setDraftResult] = useState<DraftSimResult | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);

  // Meta Explorer state
  const [metaChamp, setMetaChamp] = useState('Darius');
  const [metaRole, setMetaRole] = useState<Role>('TOP');
  const [metaEnemy, setMetaEnemy] = useState('');
  const [metaResult, setMetaResult] = useState<MetaExplorerResult | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);

  const runDraftSim = async (useGemini: boolean) => {
    setDraftLoading(true);
    const bannedChamps = bansInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await onDispatch<DraftSimResult>({
      type: 'analyze-draft-sim',
      localRole,
      allyChamps,
      enemyChamps,
      bannedChamps,
      useGemini,
    });
    if (res.ok && res.data) {
      setDraftResult(res.data);
    }
    setDraftLoading(false);
  };

  const runMetaExplore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!metaChamp.trim()) return;
    setMetaLoading(true);
    const res = await onDispatch<MetaExplorerResult>({
      type: 'explore-champion-meta',
      championName: metaChamp.trim(),
      role: metaRole,
      enemyName: metaEnemy.trim() || undefined,
    });
    if (res.ok && res.data) {
      setMetaResult(res.data);
    }
    setMetaLoading(false);
  };

  return (
    <div className="mx-auto max-w-[1260px] space-y-5">
      {/* Sub-tabs */}
      <div className="flex items-center justify-center gap-8 border-b border-v-border/70 pb-2.5 text-xs font-medium">
        <button
          type="button"
          onClick={() => setToolTab('draft-sim')}
          className={`pb-1 border-b-2 transition-colors ${
            toolTab === 'draft-sim'
              ? 'text-v-accent border-v-accent font-semibold'
              : 'text-v-muted border-transparent hover:text-v-text'
          }`}
        >
          Draft Simulator
        </button>
        <button
          type="button"
          onClick={() => setToolTab('meta-explorer')}
          className={`pb-1 border-b-2 transition-colors ${
            toolTab === 'meta-explorer'
              ? 'text-v-accent border-v-accent font-semibold'
              : 'text-v-muted border-transparent hover:text-v-text'
          }`}
        >
          Patch {status.patch} Build & Counter Explorer
        </button>
      </div>

      {/* DRAFT SIMULATOR */}
      {toolTab === 'draft-sim' && (
        <div className="space-y-4">
          <div className="v-panel p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-v-text">
                  AI Draft Simulator (All Champions · Patch {status.patch})
                </h2>
                <p className="text-xs text-v-muted">
                  Enter any 5v5 draft state to find the highest-winrate meta picks across the entire League roster.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={localRole}
                  onChange={(e) => setLocalRole(e.target.value as Role)}
                  className="v-input w-28"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      My Role: {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void runDraftSim(true)}
                  disabled={draftLoading}
                  className="v-btn-accent"
                >
                  {draftLoading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Analyze Draft with Gemini
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="v-card p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-v-accent">
                  Blue / Ally Team
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {ROLES.map((r, i) => (
                    <div key={`ally-${r}`}>
                      <label className="block text-[10px] font-mono text-v-muted mb-1">
                        {r.slice(0, 3)}
                        {r === localRole ? ' (YOU)' : ''}
                      </label>
                      <input
                        type="text"
                        value={allyChamps[i]}
                        onChange={(e) => {
                          const next = [...allyChamps];
                          next[i] = e.target.value;
                          setAllyChamps(next);
                        }}
                        placeholder={r === localRole ? 'Open' : 'Champ'}
                        className="v-input w-full text-[11px] px-2"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="v-card p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-v-loss">
                  Red / Enemy Team
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {ROLES.map((r, i) => (
                    <div key={`enemy-${r}`}>
                      <label className="block text-[10px] font-mono text-v-muted mb-1">
                        {r.slice(0, 3)}
                      </label>
                      <input
                        type="text"
                        value={enemyChamps[i]}
                        onChange={(e) => {
                          const next = [...enemyChamps];
                          next[i] = e.target.value;
                          setEnemyChamps(next);
                        }}
                        placeholder="Champ"
                        className="v-input w-full text-[11px] px-2"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-v-muted shrink-0">Bans (comma separated):</span>
              <input
                type="text"
                value={bansInput}
                onChange={(e) => setBansInput(e.target.value)}
                className="v-input flex-1"
              />
            </div>
          </div>

          {draftResult && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 v-panel p-4 space-y-2.5">
                <div className="text-xs font-semibold text-v-text">
                  Top Meta Recommendations for {draftResult.localRole}
                </div>
                <div className="space-y-2">
                  {draftResult.votes.slice(0, 8).map((v) => (
                    <div
                      key={v.championName}
                      className="v-card px-3 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getDDragonChampionIcon(status.patch, v.championKey)}
                          alt={v.championName}
                          className="h-9 w-9 rounded border border-v-border object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-v-text">{v.championName}</span>
                            <span className="rounded bg-v-elevated px-1.5 py-0.5 font-mono text-[10px] text-v-accent">
                              {v.tier}
                            </span>
                            {v.metaWinRate && (
                              <span className="font-mono text-[10px] text-v-muted">
                                {v.metaWinRate.toFixed(1)}% WR
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-v-muted truncate">{v.reason}</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-v-accent shrink-0">
                        {v.score.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 v-panel p-4 space-y-3">
                <div className="text-xs font-semibold text-v-accent flex items-center gap-1.5">
                  <Swords className="h-3.5 w-3.5" />
                  {draftResult.insight?.source === 'gemini'
                    ? 'Gemini Live Patch Draft Analysis'
                    : 'Draft Breakdown'}
                </div>
                {draftResult.insight && (
                  <>
                    <div className="text-sm font-bold text-v-text">
                      {draftResult.insight.headline}
                    </div>
                    <p className="text-xs text-v-muted leading-relaxed">
                      {draftResult.insight.summary}
                    </p>
                    <ul className="space-y-1.5 text-xs text-v-text">
                      {draftResult.insight.keyPoints.map((kp, i) => (
                        <li key={i} className="rounded bg-v-card border border-v-border px-3 py-2">
                          {kp}
                        </li>
                      ))}
                    </ul>
                    {draftResult.insight.groundingSources &&
                      draftResult.insight.groundingSources.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-1.5">
                          {draftResult.insight.groundingSources.map((s) => (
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
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* META & COUNTER EXPLORER */}
      {toolTab === 'meta-explorer' && (
        <div className="space-y-4">
          <form onSubmit={runMetaExplore} className="v-panel p-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
                Champion
              </label>
              <input
                type="text"
                value={metaChamp}
                onChange={(e) => setMetaChamp(e.target.value)}
                placeholder="e.g. Ambessa, Darius, Orianna"
                className="v-input w-full"
              />
            </div>

            <div className="w-32">
              <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
                Role
              </label>
              <select
                value={metaRole}
                onChange={(e) => setMetaRole(e.target.value as Role)}
                className="v-input w-full"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[160px]">
              <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
                Vs Lane Opponent (Optional)
              </label>
              <input
                type="text"
                value={metaEnemy}
                onChange={(e) => setMetaEnemy(e.target.value)}
                placeholder="e.g. Jax, Aatrox"
                className="v-input w-full"
              />
            </div>

            <button type="submit" disabled={metaLoading} className="v-btn-accent">
              {metaLoading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              Search Patch {status.patch} Meta
            </button>
          </form>

          {metaResult && (
            <div className="v-panel p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={getDDragonChampionIcon(status.patch, metaResult.championKey)}
                    alt={metaResult.championName}
                    className="h-12 w-12 rounded-md border border-v-border-strong object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-v-text">
                        {metaResult.championName} ({metaResult.role})
                        {metaResult.enemyName ? ` vs ${metaResult.enemyName}` : ''}
                      </h3>
                      <span className="rounded bg-v-accent/20 px-2 py-0.5 font-mono text-xs font-bold text-v-accent">
                        Tier {metaResult.tier} · {metaResult.winRateEst}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-v-muted">{metaResult.summary}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="v-card p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-v-accent">
                    Patch {metaResult.patch} Runes
                  </div>
                  <p className="text-xs text-v-text leading-relaxed">{metaResult.runesSummary}</p>
                </div>

                <div className="v-card p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-v-text">
                    Core Build Order
                  </div>
                  <ol className="space-y-1 text-xs text-v-muted">
                    {metaResult.coreItems.map((it, idx) => (
                      <li key={idx}>
                        <span className="font-mono text-v-accent">{idx + 1}.</span>{' '}
                        <span className="text-v-text">{it}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="v-card p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-v-gold">
                    Situational Pivots
                  </div>
                  <ul className="space-y-1 text-xs text-v-text">
                    {metaResult.situationalItems.map((it, idx) => (
                      <li key={idx}>• {it}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="v-card p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-v-muted">
                    Patch Notes & Meta Impact
                  </div>
                  <p className="text-xs text-v-text leading-relaxed">
                    {metaResult.patchNotesImpact}
                  </p>
                </div>

                <div className="v-card p-3.5 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-v-muted">
                    Matchup & Community Tips
                  </div>
                  <ul className="space-y-1 text-xs text-v-text">
                    {metaResult.tips.map((t, i) => (
                      <li key={i}>• {t}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {metaResult.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-v-dim">
                  <span>Live Patch Sources:</span>
                  {metaResult.sources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-v-elevated px-2 py-0.5 text-v-muted hover:text-v-accent"
                    >
                      {s.title}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
