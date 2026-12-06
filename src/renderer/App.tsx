import React, { useEffect, useState } from 'react';
import { useVerdantState } from './hooks/useVerdantState';
import { TopNavBar, type NavTab } from './components/TopNavBar';
import { ProfileView } from './components/ProfileView';
import { MacroCoachView } from './components/MacroCoachView';
import { TierListView } from './components/TierListView';
import { ToolsView } from './components/ToolsView';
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
    overlayTelemetry,
    coachInsight,
    liveChat,
    profile,
    settings,
    transport,
    wsConnected,
    dispatch,
  } = useVerdantState();

  const [activeTab, setActiveTab] = useState<NavTab>('profile');
  const [macroMatchId, setMacroMatchId] = useState<string | null>(null);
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

  // Auto-switch to Live tab whenever Champ Select or In-Game activates
  useEffect(() => {
    if (liveGame?.active || champSelect?.active) {
      setActiveTab('live');
    } else if (activeTab === 'live') {
      setActiveTab('profile');
    }
  }, [liveGame?.active, champSelect?.active]);

  // Global in-game Alt+I shortcut opens Itemization & Coach Settings directly
  useEffect(() => {
    if (!window.verdantAPI?.onOpenItemizationCoach) return;
    return window.verdantAPI.onOpenItemizationCoach(() => {
      if (liveGame?.active || champSelect?.active) {
        setActiveTab('live');
      } else {
        setSettingsOpen(true);
      }
    });
  }, [liveGame?.active, champSelect?.active]);

  const isOverlayWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'overlay';

  const isMobileRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/mobile');

  // 1. Dedicated Full-Screen Transparent In-Game HUD Overlay Window (?view=overlay)
  if (isOverlayWindow) {
    return (
      <OverlayHud
        status={status}
        liveGame={liveGame}
        telemetry={overlayTelemetry}
        overlaySettings={settings.overlay}
        onDispatch={(cmd) => void dispatch(cmd)}
      />
    );
  }

  // 2. LAN Mobile Second-Screen Companion HUD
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

  // 3. Main Desktop Application (iTero-inspired Obsidian Esports Layout)
  return (
    <div className="min-h-screen bg-v-bg text-v-text flex flex-col">
      <TopNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        status={status}
        profile={profile}
        isElectron={transport === 'electron'}
        onToggleOverlay={() => void dispatch({ type: 'toggle-overlay' })}
        onOpenQr={() => setQrOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onWindowControl={(action) => void dispatch({ type: 'window-control', action })}
      />

      <main className="flex-1 px-5 py-5 overflow-y-auto">
        {activeTab === 'live' && liveGame?.active ? (
          <InGameBuildView
            liveGame={liveGame}
            runeBuild={runeBuild}
            coachInsight={coachInsight}
            liveChat={liveChat}
            patch={status.patch}
            onDispatch={(cmd) => void dispatch(cmd)}
          />
        ) : activeTab === 'live' && champSelect?.active ? (
          <ChampSelectView
            champSelect={champSelect}
            runeBuild={runeBuild}
            coachInsight={coachInsight}
            patch={status.patch}
            onDispatch={(cmd) => void dispatch(cmd)}
          />
        ) : activeTab === 'macro' ? (
          <MacroCoachView
            profile={profile}
            status={status}
            initialMatchId={macroMatchId}
            onDispatch={dispatch}
          />
        ) : activeTab === 'tierlist' ? (
          <TierListView status={status} onDispatch={dispatch} />
        ) : activeTab === 'tools' ? (
          <ToolsView status={status} onDispatch={dispatch} />
        ) : (
          <ProfileView
            profile={profile}
            status={status}
            onDispatch={(cmd) => void dispatch(cmd)}
            onOpenMacroMatch={(matchId) => {
              setMacroMatchId(matchId);
              setActiveTab('macro');
            }}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      <QrPairingModal open={qrOpen} status={status} onClose={() => setQrOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        status={status}
        settings={settings}
        onDispatch={(cmd) => void dispatch(cmd)}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
};
