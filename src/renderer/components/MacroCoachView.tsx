import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  RefreshCw,
  Target,
} from 'lucide-react';
import { getDDragonChampionIcon } from '../../shared/champions';
import type {
  ClientCommand,
  ConnectionStatus,
  MacroReviewReport,
  RiotProfileState,
} from '../../shared/types';
import type { CommandResult } from '../../shared/ipc';

interface MacroCoachViewProps {
  profile: RiotProfileState;
  status: ConnectionStatus;
  initialMatchId: string | null;
  onDispatch: <T = unknown>(cmd: ClientCommand) => Promise<CommandResult<T>>;
}

export const MacroCoachView: React.FC<MacroCoachViewProps> = ({
  profile,
  status,
  initialMatchId,
  onDispatch,
}) => {
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    initialMatchId ?? profile.matches[0]?.matchId ?? null
  );
  const [report, setReport] = useState<MacroReviewReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialMatchId) {
      setSelectedMatchId(initialMatchId);
    } else if (!selectedMatchId && profile.matches.length > 0) {
      setSelectedMatchId(profile.matches[0].matchId);
    }
  }, [initialMatchId, profile.matches, selectedMatchId]);

  const runAnalysis = async (matchId: string) => {
    setLoading(true);
    const res = await onDispatch<MacroReviewReport>({
      type: 'analyze-match-macro',
      matchId,
    });
    if (res.ok && res.data) {
      setReport(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (selectedMatchId) {
      void runAnalysis(selectedMatchId);
    }
  }, [selectedMatchId]);

  if (profile.matches.length === 0) {
    return (
      <div className="mx-auto max-w-3xl v-panel p-10 text-center space-y-3">
        <GraduationCap className="mx-auto h-8 w-8 text-v-accent" />
        <h2 className="text-base font-bold text-v-text">AI Macro Coach</h2>
        <p className="text-xs text-v-muted max-w-md mx-auto">
          Sign in with your Riot account on the Profile tab to load your match history and run Gemini Patch {status.patch} post-game macro reviews.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1260px] grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Match Selector */}
      <aside className="lg:col-span-4 v-panel p-3 space-y-2 max-h-[76vh] overflow-y-auto">
        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-v-muted">
          Select Match to Review
        </div>
        {profile.matches.map((m) => {
          const active = m.matchId === selectedMatchId;
          return (
            <button
              key={m.matchId}
              type="button"
              onClick={() => setSelectedMatchId(m.matchId)}
              className={`w-full text-left rounded-md border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                active
                  ? 'bg-v-elevated border-v-accent/60'
                  : 'bg-v-card border-v-border hover:border-v-border-strong'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={getDDragonChampionIcon(status.patch, m.championKey)}
                  alt={m.championName}
                  className="h-9 w-9 rounded object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-v-text truncate">
                    {m.championName}
                    {m.opponentChampionName ? ` vs ${m.opponentChampionName}` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-v-muted">
                    <span className={m.win ? 'text-v-win' : 'text-v-loss'}>
                      {m.win ? 'WIN' : 'LOSS'}
                    </span>{' '}
                    · {m.kills}/{m.deaths}/{m.assists} · {m.csPerMin} CS/m
                  </div>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-v-accent shrink-0">
                {m.aiMacroScore.toFixed(1)}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Right: Detailed AI Macro Breakdown */}
      <section className="lg:col-span-8 space-y-4">
        {loading && (
          <div className="v-panel p-10 text-center space-y-2">
            <RefreshCw className="mx-auto h-6 w-6 text-v-accent animate-spin" />
            <div className="text-xs font-semibold text-v-text">
              Analyzing Patch {status.patch} macro benchmarks with Gemini...
            </div>
          </div>
        )}

        {!loading && report && (
          <>
            <div className="v-panel p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={getDDragonChampionIcon(status.patch, report.championKey)}
                    alt={report.championName}
                    className="h-12 w-12 rounded-md border border-v-border-strong object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-v-text">{report.headline}</h2>
                      <span className="rounded bg-v-elevated border border-v-border px-2 py-0.5 font-mono text-[10px] text-v-accent">
                        {report.source === 'gemini' ? 'GEMINI LIVE' : 'BASELINE'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-v-muted leading-relaxed">{report.summary}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => selectedMatchId && void runAnalysis(selectedMatchId)}
                  className="v-btn-ghost shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Re-Analyze
                </button>
              </div>

              {/* 4 Macro Pillar Scores */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 pt-2">
                {[
                  { label: 'Overall Macro', score: report.overallScore, highlight: true },
                  { label: 'Laning', score: report.laningScore },
                  { label: 'Economy / CS', score: report.economyScore },
                  { label: 'Itemization', score: report.itemizationScore },
                  { label: 'Map Impact', score: report.macroImpactScore },
                ].map((p) => (
                  <div
                    key={p.label}
                    className={`rounded-md border p-3 ${
                      p.highlight
                        ? 'bg-v-accent/10 border-v-accent/50'
                        : 'bg-v-card border-v-border'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider text-v-muted">
                      {p.label}
                    </div>
                    <div className="mt-1 text-lg font-bold font-mono text-v-text tabular-nums">
                      {p.score.toFixed(1)}
                      <span className="text-xs text-v-dim font-normal"> / 5.0</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="v-panel p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-v-win">
                  <CheckCircle2 className="h-4 w-4" />
                  Strengths
                </div>
                <ul className="space-y-2 text-xs text-v-text">
                  {report.strengths.map((s, i) => (
                    <li key={i} className="leading-relaxed text-v-muted">
                      • <span className="text-v-text">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="v-panel p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-v-loss">
                  <AlertCircle className="h-4 w-4" />
                  Key Mistakes & Leaks
                </div>
                <ul className="space-y-2 text-xs text-v-text">
                  {report.mistakes.map((s, i) => (
                    <li key={i} className="leading-relaxed text-v-muted">
                      • <span className="text-v-text">{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="v-panel p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-v-accent">
                <Target className="h-4 w-4" />
                Actionable Drills for Next Game
              </div>
              <ul className="space-y-1.5 text-xs text-v-text">
                {report.actionableDrills.map((d, i) => (
                  <li key={i} className="rounded bg-v-card border border-v-border px-3 py-2">
                    {d}
                  </li>
                ))}
              </ul>

              {report.sources.length > 0 && (
                <div className="pt-2 flex flex-wrap items-center gap-2 text-[10px] text-v-dim">
                  <span>Live Patch Sources:</span>
                  {report.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-v-elevated px-2 py-0.5 text-v-muted hover:text-v-accent"
                    >
                      {src.title}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
