import React from 'react';
import { Coins, FlaskConical, Lock, Send, Swords, Users } from 'lucide-react';
import type { ClientCommand, ConnectionStatus, MockScenarioId } from '../../shared/types';

interface MockControlBarProps {
  status: ConnectionStatus;
  championPool: string[];
  activeChampionName?: string;
  onDispatch: (cmd: ClientCommand) => void;
}

const SCENARIOS: Array<{ id: MockScenarioId; label: string; kind: 'draft' | 'live' }> = [
  { id: 'champ-select-top', label: 'Draft: Top vs Tanks', kind: 'draft' },
  { id: 'champ-select-mid', label: 'Draft: Mid vs Yasuo', kind: 'draft' },
  { id: 'champ-select-jg', label: 'Draft: Jungle Engage', kind: 'draft' },
  { id: 'in-game-healing-bruisers', label: 'Live: Heavy Healing', kind: 'live' },
  { id: 'in-game-heavy-tanks', label: 'Live: Tank Frontline', kind: 'live' },
  { id: 'in-game-snowball-carry', label: 'Live: Snowball Carry', kind: 'live' },
];

export const MockControlBar: React.FC<MockControlBarProps> = ({
  status,
  championPool,
  activeChampionName,
  onDispatch,
}) => {
  if (!status.mockMode) return null;

  const isDraft = status.mockScenario.startsWith('champ-select-');

  return (
    <div className="mx-auto mb-4 max-w-[1440px] rounded-2xl bg-m3-tertiary-container/25 border border-m3-tertiary/40 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-m3-tertiary" />
          <span className="text-xs font-bold uppercase tracking-wider text-m3-tertiary">
            Mock Match Simulator
          </span>
        </div>

        {/* Scenario Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SCENARIOS.map((sc) => {
            const active = status.mockScenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onDispatch({ type: 'set-mock-scenario', scenario: sc.id })}
                className={`m3-chip text-xs cursor-pointer border ${
                  active
                    ? 'bg-m3-primary text-m3-on-primary border-m3-primary font-semibold'
                    : 'bg-m3-surface-high text-m3-on-surface-variant border-m3-outline-variant/60 hover:bg-m3-surface-highest'
                }`}
              >
                {sc.kind === 'draft' ? (
                  <Users className="h-3 w-3" />
                ) : (
                  <Swords className="h-3 w-3" />
                )}
                {sc.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Mock Actions */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-m3-tertiary/20 pt-2.5">
        {isDraft ? (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-m3-on-surface-variant mr-1">
                Simulate Pick:
              </span>
              {championPool.slice(0, 9).map((champ) => {
                const isSelected = activeChampionName?.toLowerCase() === champ.toLowerCase();
                return (
                  <button
                    key={champ}
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'mock-select-champion',
                        championName: champ,
                        lockIn: false,
                      })
                    }
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'bg-m3-primary-container text-m3-on-primary-container border border-m3-primary/50'
                        : 'bg-m3-surface-high text-m3-on-surface-variant hover:text-m3-on-surface'
                    }`}
                  >
                    {champ}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              {activeChampionName && (
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'mock-select-champion',
                      championName: activeChampionName,
                      lockIn: true,
                    })
                  }
                  className="m3-btn-primary px-3 py-1 text-xs"
                >
                  <Lock className="h-3 w-3" />
                  Lock In + Auto-Push
                </button>
              )}
              <button
                type="button"
                onClick={() => onDispatch({ type: 'push-now' })}
                className="m3-btn-tonal px-3 py-1 text-xs"
              >
                <Send className="h-3 w-3" />
                Test Push Now
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between w-full gap-2">
            <span className="text-xs text-m3-on-surface-variant">
              Adjust simulated gold to test Gold Breakpoints & Recall Spike triggers:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDispatch({ type: 'mock-adjust-gold', delta: -400 })}
                className="m3-btn-outlined px-3 py-1 text-xs font-mono"
              >
                -400g
              </button>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'mock-adjust-gold', delta: 400 })}
                className="m3-btn-tonal px-3 py-1 text-xs font-mono text-m3-tertiary"
              >
                <Coins className="h-3.5 w-3.5" />
                +400g
              </button>
              <button
                type="button"
                onClick={() => onDispatch({ type: 'mock-adjust-gold', delta: 1200 })}
                className="m3-btn-primary px-3 py-1 text-xs font-mono"
              >
                +1200g Spike
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
