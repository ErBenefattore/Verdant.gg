import React, { useMemo, useState } from 'react';
import {
  Filter,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  getDDragonChampionIcon,
  getDDragonItemIcon,
  getDDragonSpellIcon,
  SUMMONER_SPELLS,
} from '../../shared/champions';
import {
  RIOT_REGIONS,
  type ClientCommand,
  type ConnectionStatus,
  type MatchHistoryEntry,
  type RiotProfileState,
  type RiotRegion,
  type Role,
} from '../../shared/types';

interface ProfileViewProps {
  profile: RiotProfileState;
  status: ConnectionStatus;
  onDispatch: (cmd: ClientCommand) => void;
  onOpenMacroMatch: (matchId: string) => void;
  onOpenSettings: () => void;
}

type ProfileSubTab = 'history' | 'account' | 'champions';
type QueueFilter = 'ALL' | 'Ranked Solo' | 'Ranked Flex' | 'Draft Pick';

const ROLE_FILTERS: Array<{ id: 'ALL' | Role; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'TOP', label: 'Top' },
  { id: 'JUNGLE', label: 'Jng' },
  { id: 'MIDDLE', label: 'Mid' },
  { id: 'BOTTOM', label: 'Bot' },
  { id: 'UTILITY', label: 'Sup' },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

const ScoreRing: React.FC<{ score: number; label: string; onClick?: () => void }> = ({
  score,
  label,
  onClick,
}) => {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0.05, score / 5));
  const strokeDashoffset = circumference * (1 - pct);
  const strokeColor =
    score >= 3.8 ? '#14B8A6' : score >= 2.8 ? '#EAB308' : '#EF4444';

  const inner = (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-10 w-10 flex items-center justify-center">
        <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40">
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            stroke="#222830"
            strokeWidth="3"
          />
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-bold text-v-text tabular-nums">
          {score.toFixed(1)}
        </span>
      </div>
      <span className="text-[10px] text-v-muted whitespace-nowrap">{label}</span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="rounded-md p-1 hover:bg-white/[0.05] transition-colors"
        title="Open AI Macro Coach Review"
      >
        {inner}
      </button>
    );
  }
  return inner;
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  status,
  onDispatch,
  onOpenMacroMatch,
  onOpenSettings,
}) => {
  const [subTab, setSubTab] = useState<ProfileSubTab>('history');
  const [region, setRegion] = useState<RiotRegion>(profile.account?.region ?? 'EUW1');
  const [playerName, setPlayerName] = useState(profile.account?.gameName ?? '');
  const [tagLine, setTagLine] = useState(profile.account?.tagLine ?? '');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [champSearch, setChampSearch] = useState('');

  const account = profile.account;
  const patch = status.patch;

  const filteredMatches = useMemo(() => {
    return profile.matches.filter((m) => {
      if (queueFilter !== 'ALL' && m.queueLabel !== queueFilter) return false;
      if (roleFilter !== 'ALL' && m.role !== roleFilter) return false;
      if (
        champSearch.trim() &&
        !m.championName.toLowerCase().includes(champSearch.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [profile.matches, queueFilter, roleFilter, champSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim() || !tagLine.trim()) return;
    onDispatch({
      type: 'profile-search',
      gameName: playerName.trim(),
      tagLine: tagLine.trim().replace(/^#/, ''),
      region,
    });
  };

  const handleRefresh = () => {
    if (account?.isLocalLcuAccount || status.lcuConnected) {
      onDispatch({ type: 'profile-sync-lcu' });
    } else if (account) {
      onDispatch({
        type: 'profile-search',
        gameName: account.gameName,
        tagLine: account.tagLine,
        region: account.region,
      });
    }
  };

  const lpPath = useMemo(() => {
    const pts = profile.lpHistory;
    if (pts.length < 2) return null;
    const min = Math.min(...pts.map((p) => p.lpValue)) - 25;
    const max = Math.max(...pts.map((p) => p.lpValue)) + 25;
    const span = Math.max(40, max - min);
    const w = 520;
    const h = 110;
    const coords = pts.map((p, i) => {
      const x = (i / (pts.length - 1)) * (w - 24) + 12;
      const y = h - 14 - ((p.lpValue - min) / span) * (h - 28);
      return { x, y, p };
    });
    const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    return { d, coords, w, h };
  }, [profile.lpHistory]);

  const soloRankLabel = account?.soloRank
    ? `${account.soloRank.tier} ${account.soloRank.division} · ${account.soloRank.lp} LP`
    : 'UNRANKED';

  return (
    <div className="mx-auto max-w-[1260px] space-y-5">
      {/* Sub-navigation bar (iTero Profile sub-tabs) */}
      <div className="flex items-center justify-center gap-8 border-b border-v-border/70 pb-2.5 text-xs font-medium">
        {(
          [
            { id: 'history', label: 'Match History' },
            { id: 'account', label: 'Account Statistics' },
            { id: 'champions', label: 'Champion Statistics' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`pb-1 transition-colors border-b-2 ${
              subTab === tab.id
                ? 'text-v-accent border-v-accent font-semibold'
                : 'text-v-muted border-transparent hover:text-v-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Top Riot Search + Summoner Identity Strip (iTero layout) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <form
          onSubmit={handleSearch}
          className="lg:col-span-8 v-panel px-4 py-3 flex flex-wrap items-end gap-3"
        >
          <div className="w-36">
            <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
              Region
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value as RiotRegion)}
              className="v-input w-full"
            >
              {RIOT_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[140px]">
            <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
              Player Name
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Riot ID (e.g. Faker)"
              className="v-input w-full"
            />
          </div>

          <div className="w-28">
            <label className="block text-[10px] uppercase tracking-wider text-v-muted mb-1">
              Tag Line
            </label>
            <input
              type="text"
              value={tagLine}
              onChange={(e) => setTagLine(e.target.value)}
              placeholder="EUW"
              className="v-input w-full font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPlayerName('');
                setTagLine('');
              }}
              className="v-btn-ghost"
            >
              Reset
            </button>
            <button type="submit" disabled={profile.loading} className="v-btn-primary">
              <Search className="h-3.5 w-3.5" />
              {profile.loading ? 'Loading...' : 'Search'}
            </button>
          </div>
        </form>

        {/* Summoner Card */}
        <div className="lg:col-span-4 v-panel px-4 py-3 flex items-center justify-between gap-3">
          {account ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={`https://ddragon.leagueoflegends.com/cdn/${patch}/img/profileicon/${account.profileIconId}.png`}
                  alt={account.gameName}
                  className="h-11 w-11 rounded-full border border-v-border-strong object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-v-text truncate">
                    {account.gameName}
                    <span className="text-v-muted font-normal"> #{account.tagLine}</span>
                  </div>
                  <div className="text-[11px] font-mono text-v-accent truncate">
                    {soloRankLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'profile-logout' })}
                className="flex h-8 w-8 items-center justify-center rounded text-v-muted hover:text-v-loss hover:bg-v-elevated transition-colors"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between w-full gap-2">
              <div>
                <div className="text-xs font-semibold text-v-text">Riot Account Login</div>
                <div className="text-[11px] text-v-muted">
                  {status.lcuConnected
                    ? 'League Client detected — sync directly'
                    : 'Open League Client or search Riot ID'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'profile-sync-lcu' })}
                disabled={!status.lcuConnected || profile.loading}
                className="v-btn-accent shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sync LCU
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner if any */}
      {profile.error && (
        <div className="rounded-md border border-v-loss/40 bg-v-loss/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-red-200">
          <span>{profile.error}</span>
          <button type="button" onClick={onOpenSettings} className="underline text-v-text shrink-0">
            Configure Riot API Key
          </button>
        </div>
      )}

      {/* Empty State when not signed in */}
      {!account && !profile.loading && (
        <div className="v-panel p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-v-elevated border border-v-border text-v-accent">
            <Shield className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-v-text">Connect Your Riot Account</h2>
            <p className="mx-auto max-w-md text-xs text-v-muted leading-relaxed">
              Launch the League of Legends client to auto-sign in with zero API keys, or search any Riot ID above using a Riot API key in Settings to inspect live match history, LP progression, and AI Macro Coach reviews.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onDispatch({ type: 'profile-sync-lcu' })}
              disabled={!status.lcuConnected}
              className="v-btn-accent"
            >
              <LogIn className="h-3.5 w-3.5" />
              {status.lcuConnected ? 'Sign In via League Client' : 'Waiting for League Client...'}
            </button>
            <button type="button" onClick={onOpenSettings} className="v-btn-ghost">
              Add Riot / Gemini API Keys
            </button>
          </div>
        </div>
      )}

      {/* Loaded Account Views */}
      {account && subTab === 'history' && (
        <>
          {/* Queue + Role Filter Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-md bg-v-panel border border-v-border p-0.5">
                {(['ALL', 'Ranked Solo', 'Ranked Flex', 'Draft Pick'] as QueueFilter[]).map(
                  (q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQueueFilter(q)}
                      className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                        queueFilter === q
                          ? 'bg-v-accent/15 text-v-accent border border-v-accent/40'
                          : 'text-v-muted hover:text-v-text border border-transparent'
                      }`}
                    >
                      {q === 'ALL' ? 'All Queues' : q}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center rounded-md bg-v-panel border border-v-border p-0.5">
                {ROLE_FILTERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoleFilter(r.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      roleFilter === r.id
                        ? 'bg-v-elevated text-v-accent'
                        : 'text-v-muted hover:text-v-text'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Filter className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-v-dim" />
                <input
                  type="text"
                  value={champSearch}
                  onChange={(e) => setChampSearch(e.target.value)}
                  placeholder="Filter Champions"
                  className="v-input pl-8 w-40"
                />
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={profile.loading}
                className="v-btn-ghost"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${profile.loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Summary Row: Games / Win Rate / Last 10 + Ranked Solo LP Graph */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 v-panel p-4 space-y-4">
              <div className="grid grid-cols-2 divide-x divide-v-border">
                <div className="text-center pr-3">
                  <div className="text-2xl font-bold text-v-text font-mono tabular-nums">
                    {profile.accountStats.totalGames}
                  </div>
                  <div className="text-[11px] text-v-muted">Games</div>
                </div>
                <div className="text-center pl-3">
                  <div
                    className={`text-2xl font-bold font-mono tabular-nums ${
                      profile.accountStats.winRate >= 50 ? 'text-v-win' : 'text-v-loss'
                    }`}
                  >
                    {profile.accountStats.winRate.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-v-muted">Win Rate</div>
                </div>
              </div>

              {/* Last 10 Games Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-v-muted">Last {profile.accountStats.last10.length} Games</span>
                  <span className="font-mono font-semibold tabular-nums">
                    <span className="text-v-win">
                      {profile.accountStats.last10.filter((g) => g.win).length}W
                    </span>{' '}
                    <span className="text-v-loss">
                      {profile.accountStats.last10.filter((g) => !g.win).length}L
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }).map((_, idx) => {
                    const g = profile.accountStats.last10[idx];
                    return (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-sm ${
                          !g
                            ? 'bg-v-elevated'
                            : g.win
                            ? 'bg-v-win'
                            : 'bg-v-loss'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Top 3 Recent Champions */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {profile.championStats.slice(0, 3).map((c) => (
                  <div
                    key={c.championKey}
                    className="flex items-center gap-2 rounded bg-v-card border border-v-border px-2 py-1.5"
                  >
                    <img
                      src={getDDragonChampionIcon(patch, c.championKey)}
                      alt={c.championName}
                      className="h-7 w-7 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 leading-tight">
                      <div className="text-[10px] font-mono tabular-nums">
                        <span className="text-v-win">{c.wins}W</span>{' '}
                        <span className="text-v-loss">{c.losses}L</span>
                      </div>
                      <div
                        className={`text-[11px] font-bold font-mono tabular-nums ${
                          c.winRate >= 50 ? 'text-v-win' : 'text-v-loss'
                        }`}
                      >
                        {c.winRate}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ranked Solo LP Graph */}
            <div className="lg:col-span-7 v-panel p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-v-text">
                  <TrendingUp className="h-3.5 w-3.5 text-v-accent" />
                  Ranked Solo LP Graph
                </div>
                <span className="font-mono text-[11px] text-v-muted">{soloRankLabel}</span>
              </div>

              {lpPath ? (
                <div className="mt-2 w-full">
                  <svg viewBox={`0 0 ${lpPath.w} ${lpPath.h}`} className="w-full h-32">
                    <line
                      x1="12"
                      y1="16"
                      x2={lpPath.w - 12}
                      y2="16"
                      stroke="#222830"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1="12"
                      y1={lpPath.h - 14}
                      x2={lpPath.w - 12}
                      y2={lpPath.h - 14}
                      stroke="#222830"
                      strokeDasharray="4 4"
                    />
                    <path
                      d={lpPath.d}
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {lpPath.coords.map((c, idx) => (
                      <circle
                        key={idx}
                        cx={c.x}
                        cy={c.y}
                        r="3"
                        fill={c.p.delta > 0 ? '#14B8A6' : '#EF4444'}
                      />
                    ))}
                  </svg>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-v-dim py-8">
                  Play Ranked Solo matches to populate LP progression graph
                </div>
              )}
            </div>
          </div>

          {/* Match History List (iTero row layout) */}
          <div className="space-y-2">
            {filteredMatches.length === 0 ? (
              <div className="v-panel p-8 text-center text-xs text-v-muted">
                No matches found for the current filters.
              </div>
            ) : (
              filteredMatches.map((m) => (
                <MatchRow
                  key={m.matchId}
                  match={m}
                  patch={patch}
                  onOpenMacro={() => onOpenMacroMatch(m.matchId)}
                />
              ))
            )}
          </div>
        </>
      )}

      {/* Account Statistics Sub-tab */}
      {account && subTab === 'account' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Average KDA', value: `${profile.accountStats.avgKda}:1`, accent: true },
              { label: 'CS / Minute', value: profile.accountStats.avgCsPerMin.toFixed(1) },
              { label: 'Gold / Minute', value: `${profile.accountStats.avgGpm}` },
              { label: 'Kill Participation', value: `${profile.accountStats.avgKillParticipation}%` },
              { label: 'Vision / Minute', value: profile.accountStats.avgVisionPerMin.toFixed(2) },
              { label: 'AI Draft Score', value: `${profile.accountStats.avgDraftScore.toFixed(1)} / 5.0`, accent: true },
              { label: 'AI Macro Score', value: `${profile.accountStats.avgMacroScore.toFixed(1)} / 5.0`, accent: true },
              { label: 'Record', value: `${profile.accountStats.wins}W – ${profile.accountStats.losses}L` },
            ].map((stat) => (
              <div key={stat.label} className="v-panel p-4">
                <div className="text-[11px] text-v-muted">{stat.label}</div>
                <div
                  className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                    stat.accent ? 'text-v-accent' : 'text-v-text'
                  }`}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="v-panel p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-v-muted">
              Role Distribution
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {profile.accountStats.roleBreakdown.map((r) => (
                <div key={r.role} className="v-card p-3">
                  <div className="text-xs font-semibold text-v-text">{r.role}</div>
                  <div className="mt-1 flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="text-v-muted">{r.games}G</span>
                    <span className={r.winRate >= 50 ? 'text-v-win font-bold' : 'text-v-loss font-bold'}>
                      {r.winRate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Champion Statistics Sub-tab */}
      {account && subTab === 'champions' && (
        <div className="v-panel overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-v-border bg-v-card text-[11px] uppercase tracking-wider text-v-muted">
              <tr>
                <th className="px-4 py-2.5">Champion</th>
                <th className="px-3 py-2.5 text-right">Games</th>
                <th className="px-3 py-2.5 text-right">Win Rate</th>
                <th className="px-3 py-2.5 text-right">K / D / A</th>
                <th className="px-3 py-2.5 text-right">CS/m</th>
                <th className="px-3 py-2.5 text-right">GPM</th>
                <th className="px-3 py-2.5 text-right">AI Draft</th>
                <th className="px-4 py-2.5 text-right">AI Macro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-v-border/60 font-mono tabular-nums">
              {profile.championStats.map((c) => (
                <tr key={c.championKey} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 font-sans">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getDDragonChampionIcon(patch, c.championKey)}
                        alt={c.championName}
                        className="h-7 w-7 rounded object-cover"
                      />
                      <span className="font-semibold text-v-text">{c.championName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right text-v-text">
                    {c.games}{' '}
                    <span className="text-v-muted text-[10px]">
                      ({c.wins}W-{c.losses}L)
                    </span>
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold ${
                      c.winRate >= 50 ? 'text-v-win' : 'text-v-loss'
                    }`}
                  >
                    {c.winRate}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-v-text">
                    {c.avgKills}/{c.avgDeaths}/{c.avgAssists}
                  </td>
                  <td className="px-3 py-2.5 text-right text-v-muted">{c.avgCsPerMin}</td>
                  <td className="px-3 py-2.5 text-right text-v-muted">{c.avgGpm}</td>
                  <td className="px-3 py-2.5 text-right text-v-accent font-semibold">
                    {c.avgDraftScore.toFixed(1)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-v-accent font-semibold">
                    {c.avgMacroScore.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const MatchRow: React.FC<{
  match: MatchHistoryEntry;
  patch: string;
  onOpenMacro: () => void;
}> = ({ match, patch, onOpenMacro }) => {
  const spell1 = SUMMONER_SPELLS[match.spell1Id] ?? SUMMONER_SPELLS[4];
  const spell2 = SUMMONER_SPELLS[match.spell2Id] ?? SUMMONER_SPELLS[12];
  const rowBg = match.win
    ? 'bg-gradient-to-r from-[#14b8a6]/[0.12] via-[#111417] to-[#111417] border-l-2 border-l-v-win'
    : 'bg-gradient-to-r from-[#ef4444]/[0.12] via-[#111417] to-[#111417] border-l-2 border-l-v-loss';

  return (
    <div
      className={`rounded-lg border border-v-border px-4 py-3 flex flex-wrap items-center justify-between gap-4 ${rowBg}`}
    >
      {/* Champion vs Opponent */}
      <div className="flex items-center gap-3 min-w-[150px]">
        <div className="relative">
          <img
            src={getDDragonChampionIcon(patch, match.championKey)}
            alt={match.championName}
            className="h-11 w-11 rounded-md border border-v-border-strong object-cover"
          />
          <span className="absolute -bottom-1 -right-1 rounded bg-[#090b0d] border border-v-border px-1 text-[9px] font-mono text-v-muted">
            {match.role.slice(0, 3)}
          </span>
        </div>

        {match.opponentChampionKey && (
          <>
            <span className="text-[10px] font-bold text-v-dim">VS</span>
            <img
              src={getDDragonChampionIcon(patch, match.opponentChampionKey)}
              alt={match.opponentChampionName}
              title={`vs ${match.opponentChampionName}`}
              className="h-9 w-9 rounded-md border border-v-border object-cover opacity-85"
            />
          </>
        )}
      </div>

      {/* Result / Queue / Duration / Date */}
      <div className="w-36 leading-snug">
        <div
          className={`text-xs font-bold ${match.win ? 'text-v-win' : 'text-v-loss'}`}
        >
          {match.win ? 'Victory' : 'Defeat'}
        </div>
        <div className="text-[11px] text-v-text">{match.queueLabel}</div>
        <div className="text-[10px] text-v-muted font-mono">
          {formatDuration(match.gameDurationSec)} · {formatDate(match.gameCreationMs)}
        </div>
      </div>

      {/* Summoners */}
      <div className="flex flex-col gap-1">
        <img
          src={getDDragonSpellIcon(patch, spell1.key)}
          alt={spell1.name}
          className="h-5 w-5 rounded border border-v-border"
        />
        <img
          src={getDDragonSpellIcon(patch, spell2.key)}
          alt={spell2.name}
          className="h-5 w-5 rounded border border-v-border"
        />
      </div>

      {/* 2x3 Items Grid */}
      <div className="grid grid-cols-3 gap-1 w-[88px]">
        {Array.from({ length: 6 }).map((_, idx) => {
          const itemId = match.items[idx];
          return itemId ? (
            <img
              key={`${match.matchId}-i-${idx}`}
              src={getDDragonItemIcon(patch, itemId)}
              alt={`Item ${itemId}`}
              className="h-6 w-6 rounded border border-v-border bg-v-bg"
            />
          ) : (
            <div
              key={`${match.matchId}-e-${idx}`}
              className="h-6 w-6 rounded border border-v-border/50 bg-v-bg/60"
            />
          );
        })}
      </div>

      {/* KDA / CS/m / GPM */}
      <div className="w-32 space-y-0.5 text-[11px] font-mono tabular-nums">
        <div className="flex justify-between">
          <span className="text-v-muted">K/D/A</span>
          <span className="font-semibold text-v-text">
            {match.kills}/{match.deaths}/{match.assists}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-v-muted">CS/m</span>
          <span className="text-v-text">{match.csPerMin.toFixed(1)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-v-muted">GPM</span>
          <span className="text-v-text">{match.gpm}</span>
        </div>
      </div>

      {/* AI Draft Score + AI Macro Score (unlocked & clickable!) */}
      <div className="flex items-center gap-5">
        <ScoreRing score={match.aiDraftScore} label="AI Draft Score" />
        <ScoreRing
          score={match.aiMacroScore}
          label="AI Macro Score"
          onClick={onOpenMacro}
        />
        <button
          type="button"
          onClick={onOpenMacro}
          className="hidden xl:inline-flex items-center gap-1 rounded border border-v-border bg-v-elevated px-2.5 py-1 text-[11px] font-medium text-v-accent hover:border-v-accent/50 transition-colors"
        >
          <Sparkles className="h-3 w-3" />
          Review
        </button>
      </div>
    </div>
  );
};
