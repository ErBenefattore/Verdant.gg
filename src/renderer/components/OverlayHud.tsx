import React, { useEffect, useRef, useState } from 'react';
import { Check, Move, RotateCcw, X } from 'lucide-react';
import { getDDragonChampionIcon } from '../../shared/champions';
import type {
  ActiveMonsterBuff,
  AllyUltTimer,
  ClientCommand,
  ConnectionStatus,
  DamageBreakdown,
  JungleCampTimer,
  LiveGameState,
  LiveOverlayTelemetry,
  OverlaySettings,
  TeamGoldMatchupRow,
} from '../../shared/types';

interface OverlayHudProps {
  status: ConnectionStatus;
  liveGame: LiveGameState | null;
  telemetry: LiveOverlayTelemetry;
  overlaySettings: OverlaySettings;
  onDispatch: (cmd: ClientCommand) => void;
}

type WidgetKey = keyof OverlaySettings['positions'];

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// Reference preview data shown ONLY when in Layout Edit Mode outside of an active match
const PREVIEW_CAMPS: JungleCampTimer[] = [
  { id: 'blue-gromp', label: 'Gromp', xPct: 16, yPct: 44, remainingSec: 82, respawnAtSec: 82 },
  { id: 'blue-blue', label: 'Blue', xPct: 26, yPct: 47, remainingSec: 72, respawnAtSec: 72 },
  { id: 'blue-wolves', label: 'Wolves', xPct: 26, yPct: 57, remainingSec: 72, respawnAtSec: 72 },
  { id: 'blue-raptors', label: 'Raptors', xPct: 47, yPct: 65, remainingSec: 72, respawnAtSec: 72 },
  { id: 'blue-red', label: 'Red', xPct: 53, yPct: 74, remainingSec: 72, respawnAtSec: 72 },
  { id: 'blue-krugs', label: 'Krugs', xPct: 57, yPct: 83, remainingSec: 82, respawnAtSec: 82 },
  { id: 'red-krugs', label: 'Krugs', xPct: 43, yPct: 17, remainingSec: 82, respawnAtSec: 82 },
  { id: 'red-red', label: 'Red', xPct: 47, yPct: 26, remainingSec: 72, respawnAtSec: 72 },
  { id: 'red-raptors', label: 'Raptors', xPct: 53, yPct: 35, remainingSec: 72, respawnAtSec: 72 },
  { id: 'red-wolves', label: 'Wolves', xPct: 73, yPct: 43, remainingSec: 72, respawnAtSec: 72 },
  { id: 'red-blue', label: 'Blue', xPct: 73, yPct: 53, remainingSec: 72, respawnAtSec: 72 },
  { id: 'red-gromp', label: 'Gromp', xPct: 84, yPct: 56, remainingSec: 82, respawnAtSec: 82 },
  { id: 'scuttle-top', label: 'Top Scuttle', xPct: 30, yPct: 36, remainingSec: 192, respawnAtSec: 192 },
  { id: 'scuttle-bot', label: 'Bot Scuttle', xPct: 70, yPct: 64, remainingSec: 192, respawnAtSec: 192 },
  { id: 'baron-pit', label: 'Baron', xPct: 33, yPct: 28, remainingSec: 342, respawnAtSec: 342 },
  { id: 'dragon-pit', label: 'Dragon', xPct: 67, yPct: 72, remainingSec: 282, respawnAtSec: 282 },
];

const PREVIEW_GOLD_ROWS: TeamGoldMatchupRow[] = [
  { role: 'TOP', allyChampionName: 'Darius', allyChampionKey: 'Darius', allyGold: 1650, enemyChampionName: 'Aatrox', enemyChampionKey: 'Aatrox', enemyGold: 1425, diff: 225 },
  { role: 'JUNGLE', allyChampionName: 'Amumu', allyChampionKey: 'Amumu', allyGold: 2225, enemyChampionName: 'Lee Sin', enemyChampionKey: 'LeeSin', enemyGold: 1625, diff: 600 },
  { role: 'MIDDLE', allyChampionName: 'Yone', allyChampionKey: 'Yone', allyGold: 2450, enemyChampionName: 'Orianna', enemyChampionKey: 'Orianna', enemyGold: 1825, diff: 625 },
  { role: 'BOTTOM', allyChampionName: 'Jinx', allyChampionKey: 'Jinx', allyGold: 2475, enemyChampionName: 'Miss Fortune', enemyChampionKey: 'MissFortune', enemyGold: 1725, diff: 750 },
  { role: 'UTILITY', allyChampionName: 'Thresh', allyChampionKey: 'Thresh', allyGold: 1025, enemyChampionName: 'Soraka', enemyChampionKey: 'Soraka', enemyGold: 1775, diff: -750 },
];

const PREVIEW_BUFFS: ActiveMonsterBuff[] = [
  {
    type: 'baron',
    team: 'ORDER',
    remainingSec: 108,
    holders: [
      { championName: 'Aatrox', championKey: 'Aatrox' },
      { championName: 'Amumu', championKey: 'Amumu' },
      { championName: 'Ahri', championKey: 'Ahri' },
      { championName: 'Jinx', championKey: 'Jinx' },
      { championName: 'Karma', championKey: 'Karma' },
    ],
  },
  {
    type: 'elder',
    team: 'CHAOS',
    remainingSec: 78,
    holders: [
      { championName: 'Sion', championKey: 'Sion' },
      { championName: 'Syndra', championKey: 'Syndra' },
      { championName: 'Leona', championKey: 'Leona' },
    ],
  },
];

const PREVIEW_ULTS: AllyUltTimer[] = [
  { summonerName: 'A1', championName: 'Yasuo', championKey: 'Yasuo', level: 11, isDead: false, respawnSec: 0, ultRemainingSec: 29, hpPct: 86, resourcePct: 100 },
  { summonerName: 'A2', championName: 'Diana', championKey: 'Diana', level: 10, isDead: false, respawnSec: 0, ultRemainingSec: 26, hpPct: 92, resourcePct: 68 },
  { summonerName: 'A3', championName: 'Dr. Mundo', championKey: 'DrMundo', level: 11, isDead: false, respawnSec: 0, ultRemainingSec: 0, hpPct: 100, resourcePct: 75 },
  { summonerName: 'A4', championName: 'Ashe', championKey: 'Ashe', level: 9, isDead: true, respawnSec: 21, ultRemainingSec: 58, hpPct: 0, resourcePct: 0 },
];

const DraggableWidget: React.FC<{
  widgetKey: WidgetKey;
  label: string;
  xPct: number;
  yPct: number;
  editMode: boolean;
  onMove: (key: WidgetKey, x: number, y: number) => void;
  children: React.ReactNode;
}> = ({ widgetKey, label, xPct, yPct, editMode, onMove, children }) => {
  const dragState = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);

  const curX = livePos?.x ?? xPct;
  const curY = livePos?.y ?? yPct;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!editMode) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: curX,
      origY: curY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState.current) return;
    const dxPct = ((e.clientX - dragState.current.startX) / Math.max(1, window.innerWidth)) * 100;
    const dyPct = ((e.clientY - dragState.current.startY) / Math.max(1, window.innerHeight)) * 100;
    const nextX = Math.max(0, Math.min(94, dragState.current.origX + dxPct));
    const nextY = Math.max(0, Math.min(94, dragState.current.origY + dyPct));
    setLivePos({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    if (!dragState.current) return;
    const finalX = livePos?.x ?? dragState.current.origX;
    const finalY = livePos?.y ?? dragState.current.origY;
    dragState.current = null;
    setLivePos(null);
    onMove(widgetKey, finalX, finalY);
  };

  return (
    <div
      style={{ left: `${curX}%`, top: `${curY}%` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`fixed select-none ${
        editMode
          ? 'cursor-grab active:cursor-grabbing ring-1 ring-dashed ring-v-accent/80 rounded-md'
          : 'pointer-events-none'
      }`}
    >
      {editMode && (
        <div className="mb-1 inline-flex items-center gap-1 rounded bg-[#090b0d]/90 border border-v-accent/60 px-2 py-0.5 text-[10px] font-mono font-semibold text-v-accent">
          <Move className="h-2.5 w-2.5" />
          {label}
        </div>
      )}
      {children}
    </div>
  );
};

export const OverlayHud: React.FC<OverlayHudProps> = ({
  status,
  liveGame,
  telemetry,
  overlaySettings,
  onDispatch,
}) => {
  const patch = status.patch;
  const editMode = telemetry.editMode;
  const tabHeld = telemetry.tabHeld;
  const inMatch = Boolean(liveGame?.active);

  // Force html/body/#root transparent when rendering the overlay window
  useEffect(() => {
    const prevHtml = document.documentElement.style.backgroundColor;
    const prevBody = document.body.style.backgroundColor;
    const rootEl = document.getElementById('root');
    const prevRoot = rootEl?.style.backgroundColor ?? '';
    document.documentElement.style.backgroundColor = 'transparent';
    document.body.style.backgroundColor = 'transparent';
    if (rootEl) rootEl.style.backgroundColor = 'transparent';
    return () => {
      document.documentElement.style.backgroundColor = prevHtml;
      document.body.style.backgroundColor = prevBody;
      if (rootEl) rootEl.style.backgroundColor = prevRoot;
    };
  }, []);

  const handleMove = (widget: WidgetKey, x: number, y: number) => {
    onDispatch({ type: 'set-overlay-widget-pos', widget, x, y });
  };

  // Use real live match telemetry in-game; use reference preview data ONLY during Layout Edit Mode when out of game
  const camps = inMatch ? telemetry.campTimers : editMode ? PREVIEW_CAMPS : [];
  const goldRows = inMatch ? telemetry.teamGold.rows : editMode ? PREVIEW_GOLD_ROWS : [];
  const allyTotal = inMatch ? telemetry.teamGold.allyTotal : 9825;
  const enemyTotal = inMatch ? telemetry.teamGold.enemyTotal : 8375;
  const totalDiff = allyTotal - enemyTotal;

  const activeBuffs = inMatch ? telemetry.activeBuffs : editMode ? PREVIEW_BUFFS : [];
  const dmgTaken: DamageBreakdown = inMatch
    ? telemetry.damageTaken
    : { physical: 2681, magic: 2285, trueDmg: 0 };
  const dmgDealt: DamageBreakdown = inMatch
    ? telemetry.damageDealt
    : { physical: 7576, magic: 721, trueDmg: 278 };
  const allyUlts = inMatch ? telemetry.allyUltTimers : editMode ? PREVIEW_ULTS : [];

  // Exact visibility rules requested by the user:
  const showMapTimers = overlaySettings.mapTimers && (inMatch || editMode);
  const showTeamGold = overlaySettings.teamGoldTracker && (editMode || (inMatch && tabHeld));
  const showMonsterBuffs =
    overlaySettings.monsterBuffTimer && (editMode || (inMatch && activeBuffs.length > 0));
  const showDamageTracker = overlaySettings.damageTracker && (editMode || (inMatch && tabHeld));
  const showUltTimers = overlaySettings.ultimateTimers && (inMatch || editMode) && allyUlts.length > 0;

  return (
    <div className="fixed inset-0 overflow-hidden bg-transparent">
      {/* Top Edit Mode Control Bar (only visible when dragging/editing layout) */}
      {editMode && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border border-v-accent/60 bg-[#0b0d0f]/95 px-4 py-2 shadow-xl">
          <span className="text-xs font-bold text-v-text">
            Overlay Layout Editor — Drag widgets into position
          </span>
          <button
            type="button"
            onClick={() => onDispatch({ type: 'reset-overlay-positions' })}
            className="v-btn-ghost py-1 px-2.5 text-[11px]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => onDispatch({ type: 'set-overlay-edit-mode', enabled: false })}
            className="v-btn-accent py-1 px-3 text-[11px]"
          >
            <Check className="h-3.5 w-3.5" />
            Save & Lock (Ctrl+Shift+O)
          </button>
        </div>
      )}

      {/* 1. MAP TIMERS — Just crisp numbers directly on jungle camps over the minimap */}
      {showMapTimers && (
        <DraggableWidget
          widgetKey="mapTimers"
          label="Map Timers (Align over Minimap)"
          xPct={overlaySettings.positions.mapTimers.x}
          yPct={overlaySettings.positions.mapTimers.y}
          editMode={editMode}
          onMove={handleMove}
        >
          <div
            style={{
              width: `${overlaySettings.minimapSizePx}px`,
              height: `${overlaySettings.minimapSizePx}px`,
            }}
            className={`relative ${
              editMode ? 'bg-black/45 border border-v-accent/50 rounded' : 'bg-transparent'
            }`}
          >
            {camps
              .filter((c) => c.remainingSec > 0)
              .map((camp) => (
                <span
                  key={camp.id}
                  style={{
                    left: `${camp.xPct}%`,
                    top: `${camp.yPct}%`,
                    textShadow:
                      '0 1px 3px #000, 0 0 4px #000, 1px 0 2px #000, -1px 0 2px #000',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] font-extrabold text-white tracking-tight tabular-nums leading-none"
                >
                  {formatTimer(camp.remainingSec)}
                </span>
              ))}
          </div>
        </DraggableWidget>
      )}

      {/* 2. TEAM GOLD TRACKER — Movable, shows ONLY when pressing TAB */}
      {showTeamGold && (
        <DraggableWidget
          widgetKey="teamGoldTracker"
          label="Team Gold Tracker (TAB Only)"
          xPct={overlaySettings.positions.teamGoldTracker.x}
          yPct={overlaySettings.positions.teamGoldTracker.y}
          editMode={editMode}
          onMove={handleMove}
        >
          <div className="w-[330px] rounded-lg border border-white/15 bg-[#101418]/88 px-3 py-2.5 shadow-2xl backdrop-blur-sm space-y-1.5">
            {/* Totals Row */}
            <div className="grid grid-cols-[28px_1fr_20px_48px_20px_1fr_28px] items-center gap-1 pb-1.5 border-b border-white/10 font-mono text-xs tabular-nums">
              <span className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/40 text-sky-400 font-bold">
                1
              </span>
              <span className="text-right font-bold text-white pr-1">{allyTotal}</span>
              <span className="text-center text-sky-400 font-bold text-[11px]">
                {totalDiff > 0 ? '«' : ''}
              </span>
              <div className="flex items-center justify-center">
                <div className="flex h-8 w-8 rotate-45 items-center justify-center border border-white/20 bg-[#1a2028]">
                  <span
                    className={`-rotate-45 text-[10px] font-bold ${
                      totalDiff >= 0 ? 'text-sky-400' : 'text-rose-400'
                    }`}
                  >
                    {Math.abs(totalDiff)}
                  </span>
                </div>
              </div>
              <span className="text-center text-rose-400 font-bold text-[11px]">
                {totalDiff < 0 ? '»' : ''}
              </span>
              <span className="text-left font-bold text-white pl-1">{enemyTotal}</span>
              <span className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/40 text-rose-400 font-bold">
                2
              </span>
            </div>

            {/* 5 Role Matchup Rows */}
            {goldRows.map((row) => {
              const allyAhead = row.diff > 0;
              const enemyAhead = row.diff < 0;
              const bigDiff = Math.abs(row.diff) >= 500;
              return (
                <div
                  key={row.role}
                  className="grid grid-cols-[28px_1fr_20px_48px_20px_1fr_28px] items-center gap-1 font-mono text-[11px] tabular-nums"
                >
                  <img
                    src={getDDragonChampionIcon(patch, row.allyChampionKey)}
                    alt={row.allyChampionName}
                    className="h-7 w-7 rounded border border-white/20 object-cover"
                  />
                  <span className="text-right text-slate-200 pr-1">{row.allyGold}</span>
                  <span className="text-center text-sky-400 font-bold text-[11px]">
                    {allyAhead ? (bigDiff ? '«' : '‹') : ''}
                  </span>
                  <div className="flex items-center justify-center">
                    <div className="flex h-7 w-7 rotate-45 items-center justify-center border border-white/15 bg-[#171c23]">
                      <span
                        className={`-rotate-45 text-[10px] font-bold ${
                          allyAhead
                            ? 'text-sky-400'
                            : enemyAhead
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {Math.abs(row.diff)}
                      </span>
                    </div>
                  </div>
                  <span className="text-center text-rose-400 font-bold text-[11px]">
                    {enemyAhead ? (bigDiff ? '»' : '›') : ''}
                  </span>
                  <span className="text-left text-slate-200 pl-1">{row.enemyGold}</span>
                  <img
                    src={getDDragonChampionIcon(patch, row.enemyChampionKey)}
                    alt={row.enemyChampionName}
                    className="h-7 w-7 rounded border border-white/20 object-cover"
                  />
                </div>
              );
            })}
          </div>
        </DraggableWidget>
      )}

      {/* 3. MONSTER BUFF TIMER (BARON & ELDER) — Only when active; dimmed & transparent when NOT pressing TAB */}
      {showMonsterBuffs && (
        <DraggableWidget
          widgetKey="monsterBuffTimer"
          label="Baron / Elder Buff Timer (Dimmed without TAB)"
          xPct={overlaySettings.positions.monsterBuffTimer.x}
          yPct={overlaySettings.positions.monsterBuffTimer.y}
          editMode={editMode}
          onMove={handleMove}
        >
          <div
            className={`flex items-center gap-6 rounded-xl border border-white/20 bg-[#12161b]/85 px-4 py-2.5 shadow-2xl transition-opacity duration-150 ${
              tabHeld || editMode ? 'opacity-100' : 'opacity-50'
            }`}
          >
            {activeBuffs.map((buff) => (
              <div key={`${buff.type}-${buff.team}`} className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-mono text-xs font-extrabold ${
                      buff.type === 'baron'
                        ? 'border-purple-400 bg-purple-950/90 text-purple-200'
                        : 'border-teal-300 bg-teal-950/90 text-teal-200'
                    }`}
                  >
                    {buff.type === 'baron' ? 'BN' : 'ED'}
                  </div>
                  <span className="font-mono text-lg font-extrabold text-white tabular-nums">
                    {formatTimer(buff.remainingSec)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {buff.holders.map((h, idx) => (
                    <img
                      key={`${h.championKey}-${idx}`}
                      src={getDDragonChampionIcon(patch, h.championKey)}
                      alt={h.championName}
                      className="h-6 w-6 rounded border border-white/25 object-cover"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DraggableWidget>
      )}

      {/* 4. DAMAGE TRACKER — Only visible when pressing TAB */}
      {showDamageTracker && (
        <DraggableWidget
          widgetKey="damageTracker"
          label="Damage Tracker (TAB Only)"
          xPct={overlaySettings.positions.damageTracker.x}
          yPct={overlaySettings.positions.damageTracker.y}
          editMode={editMode}
          onMove={handleMove}
        >
          <div className="w-[240px] rounded-xl border border-white/20 bg-[#12161b]/88 p-3.5 shadow-2xl backdrop-blur-sm space-y-3.5">
            <div className="flex items-center justify-end -mt-1 -mb-2">
              <X className="h-3.5 w-3.5 text-white/60" />
            </div>
            <DamageBarBlock title="Damage Taken" data={dmgTaken} />
            <DamageBarBlock title="Damage Dealt" data={dmgDealt} />
          </div>
        </DraggableWidget>
      )}

      {/* 5. ULTIMATE TIMERS — Exact countdown seconds or green ready orb over ally portraits */}
      {showUltTimers && (
        <DraggableWidget
          widgetKey="ultimateTimers"
          label="Ally Ultimate Timers"
          xPct={overlaySettings.positions.ultimateTimers.x}
          yPct={overlaySettings.positions.ultimateTimers.y}
          editMode={editMode}
          onMove={handleMove}
        >
          <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-[#0e1217]/75 px-3 py-2 shadow-xl">
            {allyUlts.map((ally) => (
              <div key={ally.summonerName} className="flex flex-col items-center">
                <div className="relative">
                  <img
                    src={getDDragonChampionIcon(patch, ally.championKey)}
                    alt={ally.championName}
                    className={`h-11 w-11 rounded-full border-2 border-[#c8aa6e] object-cover ${
                      ally.isDead ? 'grayscale brightness-50' : ''
                    }`}
                  />
                  {/* Top Ultimate Orb / Countdown Badge */}
                  {ally.ultRemainingSec > 0 ? (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-white/40 bg-[#161a20] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                      {ally.ultRemainingSec}
                    </span>
                  ) : (
                    <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full border border-emerald-200/80 bg-gradient-to-b from-emerald-300 to-emerald-600 shadow" />
                  )}

                  {/* Dead Respawn Timer */}
                  {ally.isDead && ally.respawnSec > 0 && (
                    <span
                      style={{ textShadow: '0 1px 3px #000' }}
                      className="absolute bottom-0 left-1/2 -translate-x-1/2 font-mono text-sm font-black text-red-500 tabular-nums"
                    >
                      {ally.respawnSec}
                    </span>
                  )}
                </div>

                {/* HP + Resource Bars */}
                <div className="mt-1 w-11 space-y-0.5 rounded-sm bg-black/80 p-0.5 border border-[#785a28]">
                  <div className="h-1.5 w-full bg-black/80">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${ally.hpPct}%` }}
                    />
                  </div>
                  <div className="h-1 w-full bg-black/80">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${ally.resourcePct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DraggableWidget>
      )}
    </div>
  );
};

const DamageBarBlock: React.FC<{ title: string; data: DamageBreakdown }> = ({ title, data }) => {
  const total = Math.max(1, data.physical + data.magic + data.trueDmg);
  const physPct = (data.physical / total) * 100;
  const magicPct = (data.magic / total) * 100;
  const truePct = (data.trueDmg / total) * 100;

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-white">{title}</div>
      <div className="flex h-2 w-full overflow-hidden rounded-sm bg-black/60">
        <div className="h-full bg-[#e05252]" style={{ width: `${physPct}%` }} />
        <div className="h-full bg-[#4d8bf5]" style={{ width: `${magicPct}%` }} />
        <div className="h-full bg-white" style={{ width: `${truePct}%` }} />
      </div>
      <div className="grid grid-cols-3 gap-1 pt-0.5 font-mono text-[10px] tabular-nums">
        <div>
          <div className="text-white/50">PHYS</div>
          <div className="flex items-center gap-1 text-white font-semibold">
            <span className="h-2 w-2 rounded-[1px] bg-[#e05252] inline-block" />
            {data.physical}
          </div>
        </div>
        <div>
          <div className="text-white/50">MAGIC</div>
          <div className="flex items-center gap-1 text-white font-semibold">
            <span className="h-2 w-2 rounded-[1px] bg-[#4d8bf5] inline-block" />
            {data.magic}
          </div>
        </div>
        <div>
          <div className="text-white/50">TRUE</div>
          <div className="flex items-center gap-1 text-white font-semibold">
            <span className="h-2 w-2 rounded-[1px] bg-white inline-block" />
            {data.trueDmg}
          </div>
        </div>
      </div>
    </div>
  );
};
