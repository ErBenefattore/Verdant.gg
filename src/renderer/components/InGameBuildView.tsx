import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Coins,
  ExternalLink,
  HeartPulse,
  MessageSquare,
  RefreshCw,
  Send,
  Shield,
  Swords,
  Trash2,
} from 'lucide-react';
import { getDDragonChampionIcon, getDDragonItemIcon } from '../../shared/champions';
import type {
  ClientCommand,
  CoachInsight,
  LiveChatMessage,
  LiveGameState,
  RuneBuildState,
} from '../../shared/types';

interface InGameBuildViewProps {
  liveGame: LiveGameState;
  runeBuild: RuneBuildState | null;
  coachInsight: CoachInsight | null;
  liveChat: LiveChatMessage[];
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
  liveChat,
  patch,
  onDispatch,
}) => {
  const { activePlayer, enemyProfile, nextRecallPlan, recommendations, enemyTeam, baselineBuild } =
    liveGame;
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [liveChat.length]);

  const ownedIds = new Set(activePlayer.items.map((i) => i.id));

  // Linear build steps: Starter -> Boots -> Core 1 -> Core 2 -> Core 3 -> Late Flex
  const linearSteps: Array<{
    stage: string;
    id: number;
    name: string;
    gold: number;
    owned: boolean;
  }> = [];

  if (baselineBuild) {
    if (baselineBuild.starter[0]) {
      const s = baselineBuild.starter[0];
      linearSteps.push({
        stage: 'Starter',
        id: s.id,
        name: s.name,
        gold: s.gold,
        owned: ownedIds.has(s.id) || liveGame.gameTimeSec > 900,
      });
    }
    linearSteps.push({
      stage: 'Boots',
      id: baselineBuild.boots.id,
      name: baselineBuild.boots.name,
      gold: baselineBuild.boots.gold,
      owned: ownedIds.has(baselineBuild.boots.id),
    });
    baselineBuild.core.forEach((c, idx) => {
      linearSteps.push({
        stage: `Core ${idx + 1}`,
        id: c.id,
        name: c.name,
        gold: c.gold,
        owned: ownedIds.has(c.id),
      });
    });
    if (baselineBuild.situational[0]) {
      const flex = baselineBuild.situational[0];
      linearSteps.push({
        stage: 'Late Flex',
        id: flex.id,
        name: flex.name,
        gold: flex.gold,
        owned: ownedIds.has(flex.id),
      });
    }
  }

  const nextLinearIdx = linearSteps.findIndex((s) => !s.owned);

  const sendQuestion = async (question: string) => {
    const clean = question.trim();
    if (!clean || sendingChat) return;
    setSendingChat(true);
    setChatInput('');
    onDispatch({ type: 'live-chat-ask', message: clean });
    window.setTimeout(() => setSendingChat(false), 600);
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-4">
      {/* Top Row: Player Snapshot + Linear Build Path */}
      <section className="v-panel p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={getDDragonChampionIcon(patch, activePlayer.championKey)}
              alt={activePlayer.championName}
              className="h-12 w-12 rounded-md border border-v-accent object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-v-text">{activePlayer.championName}</h2>
                <span className="rounded bg-v-accent/15 px-2 py-0.5 font-mono text-[11px] font-bold text-v-accent">
                  Lv {activePlayer.level}
                </span>
                <span className="rounded bg-v-elevated border border-v-border px-2 py-0.5 font-mono text-[11px] text-v-muted">
                  {formatGameTime(liveGame.gameTimeSec)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-v-muted tabular-nums">
                <span>
                  KDA:{' '}
                  <strong className="text-v-text">
                    {activePlayer.kills}/{activePlayer.deaths}/{activePlayer.assists}
                  </strong>
                </span>
                <span>
                  CS: <strong className="text-v-text">{activePlayer.cs}</strong>
                </span>
                <span>
                  AD/AP:{' '}
                  <strong className="text-v-text">
                    {activePlayer.attackDamage}/{activePlayer.abilityPower}
                  </strong>
                </span>
                <span>
                  AR/MR:{' '}
                  <strong className="text-v-text">
                    {activePlayer.armor}/{activePlayer.magicResist}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Current Inventory + Gold */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              {activePlayer.items.length > 0 ? (
                activePlayer.items.map((item, idx) => (
                  <img
                    key={`${item.id}-${idx}`}
                    src={getDDragonItemIcon(patch, item.id)}
                    alt={item.name}
                    title={item.name}
                    className="h-8 w-8 rounded border border-v-border bg-v-bg"
                  />
                ))
              ) : (
                <span className="text-xs text-v-dim">No items yet</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 rounded-md bg-v-gold/15 border border-v-gold/40 px-3 py-1.5">
              <Coins className="h-4 w-4 text-v-gold" />
              <span className="font-mono text-sm font-bold text-v-gold tabular-nums">
                {activePlayer.currentGold}g
              </span>
            </div>

            {runeBuild && (
              <div className="flex items-center gap-1">
                {runeBuild.presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onDispatch({ type: 'select-rune-preset', index: p.index })}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                      p.index === runeBuild.activePresetIndex
                        ? 'bg-v-accent/15 text-v-accent border-v-accent/50'
                        : 'bg-v-card text-v-muted border-v-border hover:text-v-text'
                    }`}
                  >
                    #{p.index + 1} {p.playstyleTag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* LINEAR BUILD PROGRESSION STRIP */}
        {linearSteps.length > 0 && (
          <div className="v-card p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-v-accent">
                Linear Build Path
              </span>
              <span className="text-v-muted">{nextRecallPlan.headline} — {nextRecallPlan.subtext}</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {linearSteps.map((step, idx) => {
                const isNext = idx === nextLinearIdx;
                return (
                  <React.Fragment key={`${step.stage}-${step.id}`}>
                    <div
                      className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 shrink-0 ${
                        step.owned
                          ? 'bg-v-accent/10 border-v-accent/40 opacity-75'
                          : isNext
                          ? 'bg-v-elevated border-v-accent ring-1 ring-v-accent/40'
                          : 'bg-v-panel border-v-border'
                      }`}
                    >
                      <div className="relative">
                        <img
                          src={getDDragonItemIcon(patch, step.id)}
                          alt={step.name}
                          className="h-8 w-8 rounded border border-v-border"
                        />
                        {step.owned && (
                          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-v-accent text-[#042f2e]">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="leading-tight">
                        <div className="text-[10px] font-mono text-v-muted uppercase">
                          {step.stage}
                          {isNext ? ' · NEXT' : ''}
                        </div>
                        <div className="text-xs font-semibold text-v-text whitespace-nowrap">
                          {step.name}
                        </div>
                        <div className="text-[10px] font-mono text-v-gold">{step.gold}g</div>
                      </div>
                    </div>
                    {idx < linearSteps.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-v-dim shrink-0" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Main Grid: Expanded 12-Item Page + Live 1-Minute Coach Chatbot + Enemy Threats */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Full Expanded Item Options Page (12 items, not just 6 core) */}
        <div className="xl:col-span-7 space-y-4">
          <section className="v-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-v-text">
                  <Swords className="h-4 w-4 text-v-accent" />
                  Full Itemization Options ({recommendations.length} Live-Scored Items)
                </h3>
                <p className="text-[11px] text-v-muted">
                  Core progression, spike components, anti-heal, penetration & defensive situational swaps
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'request-coach-refresh' })}
                className="v-btn-ghost py-1 px-2.5 text-[11px]"
              >
                <RefreshCw className="h-3 w-3" />
                Recalculate
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.itemId}
                  className={`rounded-md p-2.5 border transition-colors ${
                    rec.canAffordNow
                      ? 'bg-v-accent/10 border-v-accent/50'
                      : rec.category === 'situational-pivot'
                      ? 'bg-v-card border-v-border hover:border-v-gold/40'
                      : 'bg-v-card border-v-border'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <img
                      src={getDDragonItemIcon(patch, rec.itemId)}
                      alt={rec.name}
                      className="h-10 w-10 rounded border border-v-border bg-v-bg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-v-text truncate">
                          {idx + 1}. {rec.name}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                            rec.canAffordNow
                              ? 'bg-v-accent text-[#042f2e]'
                              : 'bg-v-elevated text-v-gold'
                          }`}
                        >
                          {rec.canAffordNow ? 'BUY NOW' : `${rec.goldCost}g`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-v-muted line-clamp-2">{rec.reason}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <div className="flex flex-wrap gap-1">
                          {rec.counterTags.map((tag) => (
                            <span
                              key={`${rec.itemId}-${tag}`}
                              className="rounded bg-v-elevated border border-v-border px-1.5 py-0.5 text-[9px] text-v-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        {!rec.canAffordNow && (
                          <span className="font-mono text-[10px] text-v-dim">
                            -{rec.remainingGold}g
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Compact Enemy Threat Matrix */}
          <section className="v-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-v-text">
                <AlertTriangle className="h-4 w-4 text-v-loss" />
                Enemy Threat Telemetry
              </h3>
              <div className="flex items-center gap-3 font-mono text-[11px] text-v-muted">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  {enemyProfile.avgArmor} AR / {enemyProfile.avgMr} MR
                </span>
                <span className="inline-flex items-center gap-1">
                  <HeartPulse className="h-3 w-3 text-v-loss" />
                  Heal {enemyProfile.healingThreat}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              {enemyTeam.map((enemy) => (
                <div
                  key={enemy.championName}
                  className={`rounded-md px-3 py-2 border flex items-center justify-between gap-2 ${
                    enemy.threatLevel === 'high'
                      ? 'bg-v-loss/10 border-v-loss/40'
                      : 'bg-v-card border-v-border'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getDDragonChampionIcon(patch, enemy.championKey)}
                      alt={enemy.championName}
                      className="h-8 w-8 rounded border border-v-border object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-v-text truncate">
                          {enemy.championName}
                        </span>
                        <span className="font-mono text-[10px] text-v-muted">
                          {enemy.kills}/{enemy.deaths}/{enemy.assists} · {enemy.cs} CS
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {enemy.items.slice(0, 6).map((item, idx) => (
                      <img
                        key={`${enemy.championName}-${item.id}-${idx}`}
                        src={getDDragonItemIcon(patch, item.id)}
                        alt={item.name}
                        title={item.name}
                        className="h-6 w-6 rounded border border-v-border bg-v-bg"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: LIVE 1-MINUTE COACH CHATBOT (Ask anything on demand!) */}
        <section className="xl:col-span-5 v-panel flex flex-col h-[700px] overflow-hidden">
          <div className="border-b border-v-border px-4 py-3 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-v-text">
                <MessageSquare className="h-4 w-4 text-v-accent" />
                Live Match Coach Chat
                <span className="rounded bg-v-accent/15 px-1.5 py-0.5 font-mono text-[10px] text-v-accent">
                  1m Auto-Updates
                </span>
              </div>
              <div className="text-[11px] text-v-muted">
                Receives live Patch {patch} updates every minute · Ask anything on demand
              </div>
            </div>
            {liveChat.length > 0 && (
              <button
                type="button"
                onClick={() => onDispatch({ type: 'live-chat-clear' })}
                className="text-v-dim hover:text-v-muted p-1"
                title="Clear chat"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {liveChat.length === 0 ? (
              <div className="rounded-md border border-v-border bg-v-card p-4 text-xs text-v-muted space-y-1.5">
                <div className="font-semibold text-v-text">Live Coach Connected</div>
                <p>
                  Automatic tactical updates will appear here every game minute (1:00, 2:00, 3:00…). You can also ask any build, matchup, or macro question below at any time.
                </p>
              </div>
            ) : (
              liveChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-lg border px-3 py-2.5 text-xs space-y-1.5 ${
                      msg.sender === 'user'
                        ? 'bg-v-accent/15 border-v-accent/40 text-v-text'
                        : 'bg-v-card border-v-border text-v-text'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-v-muted">
                      <span>
                        {msg.sender === 'user'
                          ? 'YOU'
                          : msg.kind === 'minute-update'
                          ? `COACH · ${formatGameTime(msg.gameTimeSec)} UPDATE`
                          : 'COACH REPLY'}
                      </span>
                      {msg.source === 'gemini' && (
                        <span className="text-v-accent">GEMINI LIVE</span>
                      )}
                    </div>
                    <p className="leading-relaxed">{msg.text}</p>
                    {msg.bullets && msg.bullets.length > 0 && (
                      <ul className="space-y-1 pt-0.5 text-[11px] text-v-muted">
                        {msg.bullets.map((b, i) => (
                          <li key={i}>• {b}</li>
                        ))}
                      </ul>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1">
                        {msg.sources.map((s) => (
                          <a
                            key={s.url}
                            href={s.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-v-elevated px-1.5 py-0.5 text-[9px] text-v-muted hover:text-v-accent"
                          >
                            {s.title}
                            <ExternalLink className="h-2 w-2" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick-Ask Prompts + Input */}
          <div className="border-t border-v-border p-3 space-y-2 bg-v-card">
            <div className="flex flex-wrap gap-1.5">
              {[
                'What should I buy on this recall?',
                'Who is the biggest threat right now?',
                'Should I splitpush or group for objective?',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="rounded border border-v-border bg-v-panel px-2 py-1 text-[10px] text-v-muted hover:text-v-text hover:border-v-border-strong transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion(chatInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask your live coach anything (items, 1v1s, objectives)..."
                className="v-input flex-1"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || sendingChat}
                className="v-btn-accent px-3"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
