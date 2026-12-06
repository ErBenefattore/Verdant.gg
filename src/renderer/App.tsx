import React, { useEffect, useState } from 'react';
import {
  Cpu,
  FlaskConical,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useVerdantState } from './hooks/useVerdantState';
import { StatusHeader } from './components/StatusHeader';
import { MockControlBar } from './components/MockControlBar';
import { ChampSelectView } from './components/ChampSelectView';
import { InGameBuildView } from './components/InGameBuildView';
import { MobileHud } from './components/MobileHud';
import { OverlayHud } from './components/OverlayHud';
import { QrPairingModal, SettingsModal } from './components/Modals';

export const App: React.FC = () => {
  const {
    status,
    champSelect,
    runeBuild,
    liveGame,
    coachInsight,
    settings,
    transport,
    wsConnected,
    dispatch,
  } = useVerdantState();

  const [qrOpen, setQrOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isNarrowScreen, setIsNarrowScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobileRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/mobile');

  // 1. Dedicated Borderless Always-On-Top Overlay Mode (Ctrl+Shift+O)
  if (status.overlayMode && transport === 'electron') {
    return (
      <OverlayHud
        status={status}
        champSelect={champSelect}
        runeBuild={runeBuild}
        liveGame={liveGame}
        onDispatch={(cmd) => void dispatch(cmd)}
      />
    );
  }

  // 2. LAN Mobile Second-Screen Companion HUD (/mobile or narrow browser window)
  if (isMobileRoute || (transport === 'websocket' && isNarrowScreen)) {
    return (
      <MobileHud
        status={status}
        champSelect={champSelect}
        runeBuild={runeBuild}
        liveGame={liveGame}
        coachInsight={coachInsight}
        wsConnected={wsConnected}
        onDispatch={(cmd) => void dispatch(cmd)}
      />
    );
  }

  // 3. Full Material Design 3 Lush Green Desktop Application
  return (
    <div className="min-h-screen bg-m3-surface text-m3-on-surface flex flex-col">
      <StatusHeader
        status={status}
        runeBuild={runeBuild}
        onToggleMock={() =>
          void dispatch({ type: 'toggle-mock', enabled: !status.mockMode })
        }
        onToggleOverlay={() => void dispatch({ type: 'toggle-overlay' })}
        onOpenQr={() => setQrOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 px-5 py-5">
        <MockControlBar
          status={status}
          championPool={settings.championPool}
          activeChampionName={champSelect?.localChampionName ?? liveGame?.activePlayer.championName}
          onDispatch={(cmd) => void dispatch(cmd)}
        />

        {liveGame?.active ? (
          <InGameBuildView
            liveGame={liveGame}
            runeBuild={runeBuild}
            coachInsight={coachInsight}
            patch={status.patch}
            onDispatch={(cmd) => void dispatch(cmd)}
          />
        ) : champSelect?.active ? (
          <ChampSelectView
            champSelect={champSelect}
            runeBuild={runeBuild}
            coachInsight={coachInsight}
            patch={status.patch}
            mockMode={status.mockMode}
            onDispatch={(cmd) => void dispatch(cmd)}
          />
        ) : (
          /* Standby / Ready Dashboard */
          <div className="mx-auto max-w-5xl py-8 space-y-6">
            <section className="m3-card overflow-hidden border border-m3-outline-variant/60">
              <div className="relative h-48 sm:h-56 w-full overflow-hidden border-b border-m3-outline-variant/50 bg-m3-surface-low">
                <img
                  src="./hero-banner.jpg"
                  alt="Verdant.gg — Real-Time League of Legends Draft & Build Coach"
                  className="h-full w-full object-cover object-center opacity-95"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-m3-surface-container via-transparent to-transparent" />
              </div>

              <div className="p-7 text-center space-y-4">
                <img
                  src="./icon-192.png"
                  alt="Verdant.gg Emblem"
                  className="mx-auto -mt-14 relative z-10 h-16 w-16 rounded-[20px] border-2 border-m3-primary/60 shadow-lg bg-m3-surface"
                />
                <div className="space-y-1.5">
                  <h2 className="text-2xl font-extrabold tracking-tight text-m3-on-surface">
                    Verdant.gg is Standing By
                  </h2>
                  <p className="mx-auto max-w-xl text-sm text-m3-on-surface-variant leading-relaxed">
                    Listening locally for your League of Legends Client (LCU) and Live Game API on{' '}
                    <code className="font-mono text-m3-primary">127.0.0.1:2999</code>. Enter Champ Select or Practice Tool—or launch the interactive Mock Match Simulator right now.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      void dispatch({
                        type: 'set-mock-scenario',
                        scenario: 'champ-select-top',
                      })
                    }
                    className="m3-btn-primary"
                  >
                    <FlaskConical className="h-4 w-4" />
                    Launch Mock Champ Select (0.1–5.0 Votes)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void dispatch({
                        type: 'set-mock-scenario',
                        scenario: 'in-game-healing-bruisers',
                      })
                    }
                    className="m3-btn-tonal"
                  >
                    <Swords className="h-4 w-4" />
                    Launch Mock Live Match
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrOpen(true)}
                    className="m3-btn-outlined"
                  >
                    <QrCode className="h-4 w-4 text-m3-primary" />
                    Pair Phone Second-Screen
                  </button>
                </div>
              </div>
            </section>

            {/* Architecture Feature Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="m3-card-low p-5 space-y-2">
                <div className="flex items-center gap-2 text-m3-primary font-bold text-sm">
                  <Radio className="h-4 w-4" />
                  Zero-Clutter Single-Slot Runes
                </div>
                <p className="text-xs text-m3-on-surface-variant leading-relaxed">
                  Tracks a single <code className="font-mono text-m3-primary">[LushCoach]</code> rune slot, cleans up stale pages on Champ Select entry, and pushes paired summoners + generic builds cleanly.
                </p>
              </div>

              <div className="m3-card-low p-5 space-y-2">
                <div className="flex items-center gap-2 text-m3-primary font-bold text-sm">
                  <Sparkles className="h-4 w-4" />
                  0.1–5.0 AI Draft & Live Solver
                </div>
                <p className="text-xs text-m3-on-surface-variant leading-relaxed">
                  Scores your core pool ({settings.championPool.slice(0, 5).join(', ')}…) dynamically in draft and pivots live buys from enemy Armor, MR, Healing, and gold spikes.
                </p>
              </div>

              <div className="m3-card-low p-5 space-y-2">
                <div className="flex items-center gap-2 text-m3-primary font-bold text-sm">
                  <Cpu className="h-4 w-4" />
                  0 FPS Impact + LAN Mobile HUD
                </div>
                <p className="text-xs text-m3-on-surface-variant leading-relaxed">
                  Hardware acceleration disabled before startup so League owns 100% of your GPU. Pair any phone on your Wi-Fi to switch presets and trigger LCU pushes remotely.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <QrPairingModal open={qrOpen} status={status} onClose={() => setQrOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onDispatch={(cmd) => void dispatch(cmd)}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
};
