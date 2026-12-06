import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Minus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { getDDragonChampionIcon } from '../../shared/champions';
import type {
  ClientCommand,
  ConnectionStatus,
  Role,
  TierListEntry,
  TierListState,
} from '../../shared/types';
import type { CommandResult } from '../../shared/ipc';

interface TierListViewProps {
  status: ConnectionStatus;
  onDispatch: <T = unknown>(cmd: ClientCommand) => Promise<CommandResult<T>>;
}

const ROLES: Array<{ id: Role; label: string }> = [
  { id: 'TOP', label: 'Top' },
  { id: 'JUNGLE', label: 'Jungle' },
  { id: 'MIDDLE', label: 'Mid' },
  { id: 'BOTTOM', label: 'ADC' },
  { id: 'UTILITY', label: 'Support' },
];

const ELOS = ['Emerald+', 'Diamond+', 'Master+', 'All Ranks'];

function tierColor(tier: TierListEntry['tier']): string {
  switch (tier) {
    case 'S+':
      return 'bg-v-accent text-[#042f2e] font-bold';
    case 'S':
      return 'bg-v-accent/20 text-v-accent border border-v-accent/40 font-bold';
    case 'A':
      return 'bg-blue-500/15 text-blue-300 border border-blue-500/30 font-semibold';
    case 'B':
      return 'bg-v-gold/15 text-v-gold border border-v-gold/30 font-semibold';
    default:
      return 'bg-v-elevated text-v-muted border border-v-border';
  }
}

export const TierListView: React.FC<TierListViewProps> = ({ status, onDispatch }) => {
  const [role, setRole] = useState<Role>('TOP');
  const [elo, setElo] = useState('Emerald+');
  const [query, setQuery] = useState('');
  const [tierData, setTierData] = useState<TierListState | null>(null);
  const [loading, setLoading] = useState(false);

  const loadTierList = async (targetRole: Role, targetElo: string, forceRefresh = false) => {
    setLoading(true);
    const res = await onDispatch<TierListState>({
      type: 'fetch-tier-list',
      role: targetRole,
      elo: targetElo,
      forceRefresh,
    });
    if (res.ok && res.data) {
      setTierData(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadTierList(role, elo, false);
  }, [role, elo]);

  const entries = (tierData?.entries ?? []).filter((e) =>
    query.trim() ? e.championName.toLowerCase().includes(query.trim().toLowerCase()) : true
  );

  return (
    <div className="mx-auto max-w-[1260px] space-y-4">
      {/* Header & Controls */}
      <div className="v-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-v-text">
              Patch {status.patch} Live Meta Tier List
            </h2>
            <span className="rounded bg-v-elevated border border-v-border px-2 py-0.5 font-mono text-[10px] text-v-accent">
              {tierData?.source === 'gemini-live' ? 'GEMINI WEB SEARCH' : 'BASELINE META'}
            </span>
          </div>
          <p className="text-xs text-v-muted mt-0.5">
            All-champion meta rankings for {elo} — grounded in current patch statistics and community reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md bg-v-bg border border-v-border p-0.5">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  role === r.id
                    ? 'bg-v-accent/15 text-v-accent'
                    : 'text-v-muted hover:text-v-text'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <select
            value={elo}
            onChange={(e) => setElo(e.target.value)}
            className="v-input w-32"
          >
            {ELOS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-v-dim" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search champion..."
              className="v-input pl-8 w-40"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadTierList(role, elo, true)}
            disabled={loading}
            className="v-btn-accent"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Live Meta
          </button>
        </div>
      </div>

      {/* Tier List Data Table */}
      <div className="v-panel overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-v-border bg-v-card text-[11px] uppercase tracking-wider text-v-muted">
            <tr>
              <th className="px-4 py-2.5 w-12">#</th>
              <th className="px-3 py-2.5">Champion</th>
              <th className="px-3 py-2.5 text-center">Tier</th>
              <th className="px-3 py-2.5 text-right">Win Rate</th>
              <th className="px-3 py-2.5 text-right">Pick Rate</th>
              <th className="px-3 py-2.5 text-right">Ban Rate</th>
              <th className="px-3 py-2.5 text-center">Trend</th>
              <th className="px-3 py-2.5">Counters</th>
              <th className="px-4 py-2.5">Patch {status.patch} Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-v-border/60">
            {entries.map((entry, idx) => (
              <tr key={`${entry.championName}-${idx}`} className="hover:bg-white/[0.02]">
                <td className="px-4 py-2.5 font-mono text-v-dim">{idx + 1}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={getDDragonChampionIcon(status.patch, entry.championKey)}
                      alt={entry.championName}
                      className="h-8 w-8 rounded border border-v-border object-cover"
                    />
                    <span className="font-semibold text-v-text">{entry.championName}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <span className={`inline-block rounded px-2 py-0.5 font-mono text-[11px] ${tierColor(entry.tier)}`}>
                    {entry.tier}
                  </span>
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${
                    entry.winRate >= 51 ? 'text-v-win' : entry.winRate < 49 ? 'text-v-loss' : 'text-v-text'
                  }`}
                >
                  {entry.winRate.toFixed(1)}%
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-v-muted tabular-nums">
                  {entry.pickRate.toFixed(1)}%
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-v-muted tabular-nums">
                  {entry.banRate.toFixed(1)}%
                </td>
                <td className="px-3 py-2.5 text-center">
                  {entry.trend === 'up' ? (
                    <ArrowUpRight className="mx-auto h-4 w-4 text-v-win" />
                  ) : entry.trend === 'down' ? (
                    <ArrowDownRight className="mx-auto h-4 w-4 text-v-loss" />
                  ) : (
                    <Minus className="mx-auto h-3.5 w-3.5 text-v-dim" />
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {entry.counters.map((c) => (
                      <span
                        key={c}
                        className="rounded bg-v-elevated border border-v-border px-1.5 py-0.5 text-[10px] text-v-muted"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-2.5 text-v-muted max-w-xs truncate" title={entry.summary}>
                  {entry.summary}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {tierData?.sources && tierData.sources.length > 0 && (
          <div className="border-t border-v-border bg-v-card px-4 py-2.5 flex flex-wrap items-center gap-2 text-[10px] text-v-dim">
            <span>Grounding Sources:</span>
            {tierData.sources.map((s) => (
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
    </div>
  );
};
