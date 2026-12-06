import React from 'react';
import {
  ArrowLeftRight,
  Check,
  Package,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  getDDragonItemIcon,
  getDDragonSpellIcon,
  SUMMONER_SPELL_LIST,
} from '../../shared/champions';
import type { ClientCommand, RuneBuildState } from '../../shared/types';

interface RuneBuildSelectorProps {
  runeBuild: RuneBuildState;
  patch: string;
  compact?: boolean;
  onDispatch: (cmd: ClientCommand) => void;
}

export const RuneBuildSelector: React.FC<RuneBuildSelectorProps> = ({
  runeBuild,
  patch,
  compact = false,
  onDispatch,
}) => {
  const activePreset = runeBuild.presets[runeBuild.activePresetIndex] ?? runeBuild.presets[0];
  const { pushStatus, activeSummoners } = runeBuild;

  const runeOk =
    pushStatus.runePageStatus === 'replaced' ||
    pushStatus.runePageStatus === 'created' ||
    pushStatus.runePageStatus === 'mock-pushed';
  const summOk =
    pushStatus.summonersStatus === 'pushed' || pushStatus.summonersStatus === 'mock-pushed';
  const itemOk =
    pushStatus.itemSetStatus === 'pushed' || pushStatus.itemSetStatus === 'mock-pushed';

  return (
    <section className="m3-card p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-m3-on-surface">
              3 Playable Rune Sets · Summoners & Generic Build
            </h2>
            <span className="m3-chip bg-m3-primary-container/70 text-m3-on-primary-container text-[11px]">
              {runeBuild.championName} · {runeBuild.role}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-m3-on-surface-variant">
            Selecting any option replaces your single <code className="font-mono text-m3-primary">[LushCoach]</code> rune page cleanly, pushes optimal summoners, and updates the paired generic build.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(runeBuild.manualPresetOverride || runeBuild.manualSummonerOverride) && (
            <button
              type="button"
              onClick={() => onDispatch({ type: 'reset-overrides' })}
              className="m3-btn-outlined px-3 py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Overrides
            </button>
          )}
          <button
            type="button"
            onClick={() => onDispatch({ type: 'push-now' })}
            className="m3-btn-primary px-3.5 py-1.5 text-xs"
          >
            <Send className="h-3.5 w-3.5" />
            Push Active to LCU
          </button>
        </div>
      </div>

      {/* 3 Selectable M3 Preset Cards */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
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
              className={`text-left rounded-2xl p-4 border transition-all duration-200 ease-m3 cursor-pointer ${
                selected
                  ? 'bg-m3-primary-container/50 border-m3-primary ring-1 ring-m3-primary/40'
                  : 'bg-m3-surface-high border-m3-outline-variant/60 hover:bg-m3-surface-highest'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold font-mono ${
                      selected
                        ? 'bg-m3-primary text-m3-on-primary'
                        : 'bg-m3-surface-highest text-m3-on-surface-variant'
                    }`}
                  >
                    {selected ? <Check className="h-3.5 w-3.5" /> : preset.index + 1}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-m3-on-surface leading-tight">
                      {preset.title}
                    </div>
                    <div className="text-[11px] font-medium text-m3-primary">
                      {preset.playstyleTag}
                    </div>
                  </div>
                </div>
                {preset.index === 0 && (
                  <span className="rounded-full bg-m3-secondary-container px-2 py-0.5 text-[10px] font-semibold text-m3-on-secondary-container">
                    Auto #1
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs text-m3-on-surface-variant leading-relaxed">
                {preset.matchupNote}
              </p>

              {/* Runes Summary */}
              <div className="mt-3 rounded-xl bg-m3-surface/65 p-2.5 border border-m3-outline-variant/40 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-m3-primary">
                    {preset.runes.primaryStyleName}
                  </span>
                  <span className="text-m3-secondary">
                    + {preset.runes.subStyleName}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {preset.runes.perkNames.map((name, i) => (
                    <span
                      key={`${preset.id}-p-${i}`}
                      className={`rounded-full px-2 py-0.5 text-[10px] ${
                        i === 0
                          ? 'bg-m3-primary/20 text-m3-on-primary-container font-semibold'
                          : 'bg-m3-surface-high text-m3-on-surface-variant'
                      }`}
                    >
                      {name}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1 pt-0.5 text-[10px] font-mono text-m3-outline">
                  Shards: {preset.runes.shardNames.join(' · ')}
                </div>
              </div>

              {/* Paired Summoners + Core Items Preview */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[preset.summoners.spell1, preset.summoners.spell2].map((sp) => (
                    <img
                      key={sp.id}
                      src={getDDragonSpellIcon(patch, sp.key)}
                      alt={sp.name}
                      title={sp.name}
                      className="h-6 w-6 rounded-lg border border-m3-outline-variant/60 bg-m3-surface"
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <img
                    src={getDDragonItemIcon(patch, preset.genericBuild.boots.id)}
                    alt={preset.genericBuild.boots.name}
                    title={preset.genericBuild.boots.name}
                    className="h-6 w-6 rounded-lg border border-m3-outline-variant/60 bg-m3-surface"
                  />
                  {preset.genericBuild.core.map((item) => (
                    <img
                      key={item.id}
                      src={getDDragonItemIcon(patch, item.id)}
                      alt={item.name}
                      title={`${item.name} (${item.gold}g)`}
                      className="h-6 w-6 rounded-lg border border-m3-primary/40 bg-m3-surface"
                    />
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Paired Summoner Spells & Generic Baseline Build Details */}
      {activePreset && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Summoner Spells Control Module */}
          <div className="lg:col-span-5 m3-module p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-m3-on-surface">
                <Zap className="h-3.5 w-3.5 text-m3-primary" />
                Active Summoner Spells
              </span>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'swap-summoners' })}
                className="m3-chip bg-m3-surface-highest text-m3-on-surface hover:bg-m3-primary-container hover:text-m3-on-primary-container cursor-pointer"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Swap D / F
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['D', 'F'] as const).map((slot, idx) => {
                const current = idx === 0 ? activeSummoners.spell1 : activeSummoners.spell2;
                const other = idx === 0 ? activeSummoners.spell2 : activeSummoners.spell1;
                return (
                  <div
                    key={slot}
                    className="flex items-center gap-2 rounded-xl bg-m3-surface-container p-2 border border-m3-outline-variant/50"
                  >
                    <img
                      src={getDDragonSpellIcon(patch, current.key)}
                      alt={current.name}
                      className="h-8 w-8 rounded-lg border border-m3-primary/40"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-mono uppercase text-m3-outline">
                        Key {slot}
                      </div>
                      <select
                        value={current.id}
                        onChange={(e) => {
                          const newId = Number(e.target.value);
                          onDispatch({
                            type: 'set-summoners',
                            spell1Id: idx === 0 ? newId : other.id,
                            spell2Id: idx === 1 ? newId : other.id,
                          });
                        }}
                        className="w-full bg-transparent text-xs font-semibold text-m3-on-surface focus:outline-none cursor-pointer"
                      >
                        {SUMMONER_SPELL_LIST.map((sp) => (
                          <option
                            key={sp.id}
                            value={sp.id}
                            className="bg-m3-surface-container text-m3-on-surface"
                          >
                            {sp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-m3-on-surface-variant">
              {activePreset.summoners.reason}
            </p>
          </div>

          {/* Paired Generic Baseline Item Build Module */}
          <div className="lg:col-span-7 m3-module p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-m3-on-surface">
                <Package className="h-3.5 w-3.5 text-m3-primary" />
                Paired Generic Baseline Build ({activePreset.playstyleTag})
              </span>
              <span className="text-[11px] text-m3-outline">
                Starting baseline for live solver
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Starter + Boots */}
              {activePreset.genericBuild.starter.map((s) => (
                <div
                  key={`st-${s.id}`}
                  className="flex items-center gap-1.5 rounded-xl bg-m3-surface-container px-2.5 py-1.5 border border-m3-outline-variant/50"
                >
                  <img
                    src={getDDragonItemIcon(patch, s.id)}
                    alt={s.name}
                    className="h-6 w-6 rounded-md"
                  />
                  <div>
                    <div className="text-[11px] font-semibold text-m3-on-surface leading-none">
                      {s.name}
                    </div>
                    <div className="text-[10px] font-mono text-m3-outline">Starter</div>
                  </div>
                </div>
              ))}

              <div className="flex items-center gap-1.5 rounded-xl bg-m3-surface-container px-2.5 py-1.5 border border-m3-outline-variant/50">
                <img
                  src={getDDragonItemIcon(patch, activePreset.genericBuild.boots.id)}
                  alt={activePreset.genericBuild.boots.name}
                  className="h-6 w-6 rounded-md"
                />
                <div>
                  <div className="text-[11px] font-semibold text-m3-on-surface leading-none">
                    {activePreset.genericBuild.boots.name}
                  </div>
                  <div className="text-[10px] font-mono text-m3-tertiary">
                    {activePreset.genericBuild.boots.gold}g · Boots
                  </div>
                </div>
              </div>

              {/* Core 1-2-3 */}
              {activePreset.genericBuild.core.map((item, idx) => (
                <div
                  key={`core-${item.id}`}
                  className="flex items-center gap-1.5 rounded-xl bg-m3-primary-container/35 px-2.5 py-1.5 border border-m3-primary/35"
                  title={item.reason}
                >
                  <img
                    src={getDDragonItemIcon(patch, item.id)}
                    alt={item.name}
                    className="h-6 w-6 rounded-md"
                  />
                  <div>
                    <div className="text-[11px] font-semibold text-m3-on-primary-container leading-none">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-mono text-m3-tertiary">
                      Core #{idx + 1} · {item.gold}g
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Situational Tags */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-m3-outline mr-1">Situational:</span>
              {activePreset.genericBuild.situational.map((sit) => (
                <span
                  key={`sit-${sit.id}`}
                  className="inline-flex items-center gap-1 rounded-full bg-m3-surface-container px-2.5 py-0.5 text-[11px] text-m3-secondary border border-m3-outline-variant/50"
                  title={sit.trigger}
                >
                  <img
                    src={getDDragonItemIcon(patch, sit.id)}
                    alt={sit.name}
                    className="h-4 w-4 rounded"
                  />
                  {sit.name}
                  <span className="text-[10px] text-m3-primary">({sit.tag})</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LCU Automation Feedback Strip */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs border ${
            runeOk
              ? 'bg-m3-primary-container/40 border-m3-primary/40 text-m3-on-primary-container'
              : 'bg-m3-surface-low border-m3-outline-variant/40 text-m3-on-surface-variant'
          }`}
        >
          <Shield className="h-3.5 w-3.5 shrink-0 text-m3-primary" />
          <span className="truncate">{pushStatus.runePageMessage}</span>
        </div>

        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs border ${
            summOk
              ? 'bg-m3-primary-container/40 border-m3-primary/40 text-m3-on-primary-container'
              : 'bg-m3-surface-low border-m3-outline-variant/40 text-m3-on-surface-variant'
          }`}
        >
          <Zap className="h-3.5 w-3.5 shrink-0 text-m3-primary" />
          <span className="truncate">{pushStatus.summonersMessage}</span>
        </div>

        <div
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs border ${
            itemOk
              ? 'bg-m3-primary-container/40 border-m3-primary/40 text-m3-on-primary-container'
              : 'bg-m3-surface-low border-m3-outline-variant/40 text-m3-on-surface-variant'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-m3-secondary" />
          <span className="truncate">{pushStatus.itemSetMessage}</span>
        </div>
      </div>
    </section>
  );
};
