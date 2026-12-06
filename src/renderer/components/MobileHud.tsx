import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Coins,
  Crown,
  FlaskConical,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  getDDragonChampionIcon,
  getDDragonItemIcon,
  getDDragonSpellIcon,
} from '../../shared/champions';
import type {
  ChampSelectState,
  ClientCommand,
  CoachInsight,
  ConnectionStatus,
  LiveGameState,
  RuneBuildState,
} from '../../shared/types';

interface MobileHudProps {
  status: ConnectionStatus;
  champSelect: ChampSelectState | null;
  runeBuild: RuneBuildState | null;
  liveGame: LiveGameState | null;
  coachInsight: CoachInsight | null;
  wsConnected: boolean;
  onDispatch: (cmd: ClientCommand) => void;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

export const MobileHud: React.FC<MobileHudProps> = ({
  status,
  champSelect,
  runeBuild,
  liveGame,
  coachInsight,
  wsConnected,
  onDispatch,
}) => {
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockNote, setWakeLockNote] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const requestWakeLock = async () => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) {
      setWakeLockNote('Wake Lock unsupported on this browser');
      return;
    }
    try {
      if (wakeLockActive && sentinelRef.current) {
        await sentinelRef.current.release();
        sentinelRef.current = null;
        setWakeLockActive(false);
        return;
      }
      const sentinel = await nav.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setWakeLockActive(true);
      setWakeLockNote(null);
      sentinel.addEventListener?.('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockNote('Requires HTTPS or localhost on some mobile browsers');
      setWakeLockActive(false);
    }
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockActive) {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinelRef.current?.release();
    };
  }, [wakeLockActive]);

  const patch = status.patch;

  return (
    <div className="min-h-screen bg-m3-surface text-m3-on-surface pb-10">
      {/* Sticky Mobile Top Bar */}
      <header className="sticky top-0 z-30 border-b border-m3-outline-variant/60 bg-m3-surface/95 backdrop-blur-md px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img
              src="/icon-192.png"
              alt="Verdant.gg"
              className="h-8 w-8 rounded-xl border border-m3-primary/40 object-cover"
            />
            <div>
              <div className="text-sm font-extrabold leading-tight">Verdant.gg Mobile</div>
              <div className="text-[10px] font-mono text-m3-outline">
                Patch {patch} · LAN HUD
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`m3-chip px-2.5 py-1 text-[11px] border ${
                wsConnected
                  ? 'bg-m3-primary-container/70 text-m3-on-primary-container border-m3-primary/40'
                  : 'bg-m3-error-container text-m3-error border-m3-error/40'
              }`}
            >
              {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {wsConnected ? 'PC Linked' : 'Offline'}
            </span>
            <button
              type="button"
              onClick={() => onDispatch({ type: 'toggle-mock', enabled: !status.mockMode })}
              className={`m3-chip px-2.5 py-1 text-[11px] border ${
                status.mockMode
                  ? 'bg-m3-tertiary-container text-m3-on-tertiary-container border-m3-tertiary/50'
                  : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/50'
              }`}
            >
              <FlaskConical className="h-3 w-3" />
              Mock
            </button>
          </div>
        </div>

        {/* Tap to Keep Screen Awake (navigator.wakeLock) */}
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => void requestWakeLock()}
            className={`w-full rounded-full py-2 px-4 text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              wakeLockActive
                ? 'bg-m3-primary text-m3-on-primary'
                : 'bg-m3-secondary-container text-m3-on-secondary-container border border-m3-outline-variant/60'
            }`}
          >
            <Sun className="h-4 w-4" />
            {wakeLockActive
              ? 'Screen Awake Active (Tap to Release)'
              : 'Tap to Keep Screen Awake'}
          </button>
          {wakeLockNote && (
            <p className="mt-1 text-center text-[10px] text-m3-tertiary">{wakeLockNote}</p>
          )}
        </div>
      </header>

      <main className="p-4 space-y-4 max-w-xl mx-auto">
        {/* === LIVE IN-GAME VIEW ON MOBILE === */}
        {liveGame?.active && (
          <>
            {/* Gold & Next Recall Card */}
            <section className="m3-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src={getDDragonChampionIcon(patch, liveGame.activePlayer.championKey)}
                    alt={liveGame.activePlayer.championName}
                    className="h-11 w-11 rounded-xl border border-m3-primary"
                  />
                  <div>
                    <div className="text-sm font-extrabold">
                      {liveGame.activePlayer.championName} · Lv {liveGame.activePlayer.level}
                    </div>
                    <div className="font-mono text-xs text-m3-on-surface-variant">
                      {liveGame.activePlayer.kills}/{liveGame.activePlayer.deaths}/
                      {liveGame.activePlayer.assists} · {liveGame.activePlayer.cs} CS
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-full bg-m3-tertiary-container/70 px-3 py-1 border border-m3-tertiary/50">
                  <Coins className="h-3.5 w-3.5 text-m3-tertiary" />
                  <span className="font-mono text-sm font-bold text-m3-tertiary">
                    {liveGame.activePlayer.currentGold}g
                  </span>
                </div>
              </div>

              <div className="m3-module p-3 space-y-2">
                <div className="text-xs font-bold text-m3-primary">
                  {liveGame.nextRecallPlan.headline}
                </div>
                <p className="text-xs text-m3-on-surface-variant">
                  {liveGame.nextRecallPlan.subtext}
                </p>
                <div className="space-y-1.5 pt-1">
                  {liveGame.nextRecallPlan.goldBreakpoints.map((bp) => {
                    const pct = Math.min(
                      100,
                      Math.round((bp.currentGold / Math.max(1, bp.targetGold)) * 100)
                    );
                    return (
                      <div key={bp.label} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium">{bp.label}</span>
                          <span
                            className={`font-mono font-bold ${
                              bp.reached ? 'text-m3-primary' : 'text-m3-tertiary'
                            }`}
                          >
                            {bp.reached ? 'READY' : `-${bp.deltaGold}g`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-m3-surface-container overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              bp.reached ? 'bg-m3-primary' : 'bg-m3-tertiary'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Dynamic Build Cards */}
            <section className="m3-card p-4 space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Swords className="h-4 w-4 text-m3-primary" />
                Live Next-Buy Recommendations
              </h2>
              {liveGame.recommendations.slice(0, 4).map((rec) => (
                <div
                  key={rec.itemId}
                  className={`rounded-2xl p-3 border flex items-center gap-3 ${
                    rec.canAffordNow
                      ? 'bg-m3-primary-container/40 border-m3-primary/60'
                      : 'bg-m3-surface-high border-m3-outline-variant/50'
                  }`}
                >
                  <img
                    src={getDDragonItemIcon(patch, rec.itemId)}
                    alt={rec.name}
                    className="h-10 w-10 rounded-xl border border-m3-outline-variant/60 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{rec.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          rec.canAffordNow
                            ? 'bg-m3-primary text-m3-on-primary'
                            : 'bg-m3-surface-container text-m3-tertiary'
                        }`}
                      >
                        {rec.canAffordNow ? 'BUY NOW' : `${rec.goldCost}g`}
                      </span>
                    </div>
                    <p className="text-[11px] text-m3-on-surface-variant mt-0.5">
                      {rec.reason}
                    </p>
                  </div>
                </div>
              ))}
            </section>

            {/* Enemy Threat Alert Cards */}
            <section className="m3-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="h-4 w-4 text-m3-error" />
                  Enemy Threat Watch
                </h2>
                <span className="font-mono text-[11px] text-m3-on-surface-variant">
                  Heal {liveGame.enemyProfile.healingThreat} · AR {liveGame.enemyProfile.avgArmor}
                </span>
              </div>
              {liveGame.enemyTeam.slice(0, 3).map((e) => (
                <div
                  key={e.championName}
                  className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                    e.threatLevel === 'high'
                      ? 'bg-m3-error-container/35 border-m3-error/50'
                      : 'bg-m3-surface-high border-m3-outline-variant/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getDDragonChampionIcon(patch, e.championKey)}
                      alt={e.championName}
                      className="h-9 w-9 rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{e.championName}</div>
                      <div className="font-mono text-[10px] text-m3-outline">
                        {e.kills}/{e.deaths}/{e.assists} · {e.threatTags.join(' · ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {e.items.slice(0, 3).map((it, idx) => (
                      <img
                        key={`${e.championName}-${it.id}-${idx}`}
                        src={getDDragonItemIcon(patch, it.id)}
                        alt={it.name}
                        className="h-6 w-6 rounded-md"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {/* === CHAMP SELECT VIEW ON MOBILE === */}
        {champSelect?.active && (
          <>
            {/* 3-Option Rune + Summoners + Paired Generic Build Selector (Triggers LCU Push over WebSocket) */}
            {runeBuild && (
              <section className="m3-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-m3-on-surface">
                      Tap to Push Rune + Summs + Build
                    </h2>
                    <p className="text-[11px] text-m3-on-surface-variant">
                      {runeBuild.championName} · Sends live over LAN to PC LCU
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDispatch({ type: 'swap-summoners' })}
                    className="m3-chip bg-m3-secondary-container text-m3-on-secondary-container text-[11px]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Swap D/F
                  </button>
                </div>

                {/* Active Summoners Bar */}
                <div className="flex items-center justify-between rounded-2xl bg-m3-surface-high px-3 py-2 border border-m3-outline-variant/50">
                  <div className="flex items-center gap-2">
                    <img
                      src={getDDragonSpellIcon(patch, runeBuild.activeSummoners.spell1.key)}
                      alt={runeBuild.activeSummoners.spell1.name}
                      className="h-7 w-7 rounded-lg"
                    />
                    <span className="text-xs font-semibold">
                      D: {runeBuild.activeSummoners.spell1.name}
                    </span>
                    <span className="text-m3-outline">·</span>
                    <img
                      src={getDDragonSpellIcon(patch, runeBuild.activeSummoners.spell2.key)}
                      alt={runeBuild.activeSummoners.spell2.name}
                      className="h-7 w-7 rounded-lg"
                    />
                    <span className="text-xs font-semibold">
                      F: {runeBuild.activeSummoners.spell2.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDispatch({ type: 'push-now' })}
                    className="rounded-full bg-m3-primary px-2.5 py-1 text-[11px] font-bold text-m3-on-primary inline-flex items-center gap-1"
                  >
                    <Send className="h-3 w-3" />
                    Push
                  </button>
                </div>

                {/* 3 Selectable Preset Cards */}
                <div className="space-y-2.5">
                  {runeBuild.presets.map((preset) => {
                    const selected = preset.index === runeBuild.activePresetIndex;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onDispatch({
                            type: 'select-rune-preset',
                            index: preset.index,
                            forcePush: true,
                          })
                        }
                        className={`w-full text-left rounded-2xl p-3.5 border transition-all ${
                          selected
                            ? 'bg-m3-primary-container/50 border-m3-primary'
                            : 'bg-m3-surface-high border-m3-outline-variant/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                                selected
                                  ? 'bg-m3-primary text-m3-on-primary'
                                  : 'bg-m3-surface-highest text-m3-on-surface-variant'
                              }`}
                            >
                              {selected ? <Check className="h-3.5 w-3.5" /> : preset.index + 1}
                            </span>
                            <div>
                              <div className="text-xs font-bold">{preset.title}</div>
                              <div className="text-[10px] text-m3-primary">
                                {preset.runes.primaryStyleName} + {preset.runes.subStyleName} ·{' '}
                                {preset.runes.perkNames[0]}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            {preset.genericBuild.core.map((item) => (
                              <img
                                key={item.id}
                                src={getDDragonItemIcon(patch, item.id)}
                                alt={item.name}
                                className="h-6 w-6 rounded-md border border-m3-outline-variant/60"
                              />
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-m3-surface-low px-3 py-2 text-[11px] text-m3-primary border border-m3-outline-variant/40">
                  {runeBuild.pushStatus.runePageMessage} · {runeBuild.pushStatus.summonersMessage}
                </div>
              </section>
            )}

            {/* 0.1–5.0 Champ Select Vote List */}
            <section className="m3-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Crown className="h-4 w-4 text-m3-primary" />
                  0.1–5.0 Draft Votes ({champSelect.localRole})
                </h2>
                <span className="font-mono text-[11px] text-m3-outline">
                  {champSelect.phase}
                </span>
              </div>

              <div className="space-y-2">
                {champSelect.votes.map((cand) => {
                  const unavailable = cand.isBanned || cand.isPicked;
                  return (
                    <div
                      key={cand.championName}
                      onClick={() => {
                        if (status.mockMode && !unavailable) {
                          onDispatch({
                            type: 'mock-select-champion',
                            championName: cand.championName,
                            lockIn: false,
                          });
                        }
                      }}
                      className={`rounded-2xl p-2.5 border flex items-center gap-2.5 ${
                        cand.isHovered
                          ? 'bg-m3-primary-container/40 border-m3-primary'
                          : unavailable
                          ? 'bg-m3-surface-low/60 border-m3-outline-variant/30 opacity-50'
                          : 'bg-m3-surface-high border-m3-outline-variant/50'
                      }`}
                    >
                      <img
                        src={getDDragonChampionIcon(patch, cand.championKey)}
                        alt={cand.championName}
                        className="h-9 w-9 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">
                            {cand.championName}{' '}
                            <span className="text-[10px] font-mono text-m3-primary">
                              {cand.tier}
                            </span>
                          </span>
                          <span className="rounded-full bg-m3-surface-container px-2 py-0.5 font-mono text-xs font-bold text-m3-primary border border-m3-primary/40">
                            {cand.score.toFixed(1)}
                          </span>
                        </div>
                        <p className="text-[11px] text-m3-on-surface-variant truncate">
                          {cand.reason}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Coach Insight Card (Shared) */}
        {coachInsight && (
          <section className="m3-card-low p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-m3-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {coachInsight.source === 'gemini' ? 'Gemini Coach' : 'Verdant Coach'}
            </div>
            <div className="text-sm font-bold">{coachInsight.headline}</div>
            <p className="text-xs text-m3-on-surface-variant">{coachInsight.summary}</p>
          </section>
        )}

        {/* Idle Standby State */}
        {!champSelect?.active && !liveGame?.active && (
          <section className="m3-card p-6 text-center space-y-3">
            <ShieldCheck className="mx-auto h-10 w-10 text-m3-primary" />
            <h2 className="text-base font-bold">Waiting for League Match</h2>
            <p className="text-xs text-m3-on-surface-variant leading-relaxed">
              Enter Champ Select or Practice Tool on your PC. Your phone will switch views automatically with zero delay.
            </p>
            <button
              type="button"
              onClick={() =>
                onDispatch({ type: 'set-mock-scenario', scenario: 'champ-select-top' })
              }
              className="m3-btn-primary w-full text-xs"
            >
              <FlaskConical className="h-4 w-4" />
              Try Mock Champ Select on Phone
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
