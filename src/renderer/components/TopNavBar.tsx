import React from 'react';
import {
  Award,
  GraduationCap,
  Layers,
  Minus,
  QrCode,
  Radio,
  Settings,
  Square,
  Swords,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type { ConnectionStatus, RiotProfileState } from '../../shared/types';

export type NavTab = 'profile' | 'macro' | 'tierlist' | 'tools' | 'live';

interface TopNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  status: ConnectionStatus;
  profile: RiotProfileState;
  isElectron: boolean;
  onToggleOverlay: () => void;
  onOpenQr: () => void;
  onOpenSettings: () => void;
  onWindowControl: (action: 'minimize' | 'maximize' | 'close') => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeTab,
  onSelectTab,
  status,
  profile,
  isElectron,
  onToggleOverlay,
  onOpenQr,
  onOpenSettings,
  onWindowControl,
}) => {
  const hasLiveSession = status.mode === 'champ-select' || status.mode === 'in-game';
  const account = profile.account;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: string }> = [
    { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
    { id: 'macro', label: 'Macro Coach', icon: <GraduationCap className="h-4 w-4" /> },
    { id: 'tierlist', label: 'Tier List', icon: <Award className="h-4 w-4" /> },
    { id: 'tools', label: 'Tools', icon: <Wrench className="h-4 w-4" /> },
  ];

  if (hasLiveSession) {
    navItems.push({
      id: 'live',
      label: status.mode === 'in-game' ? 'Live Match' : 'Champ Select',
      icon: <Swords className="h-4 w-4" />,
      badge: 'LIVE',
    });
  }

  const profileIconUrl = account
    ? `https://ddragon.leagueoflegends.com/cdn/${status.patch}/img/profileicon/${account.profileIconId}.png`
    : null;

  return (
    <header className="drag-region sticky top-0 z-40 h-14 border-b border-v-border bg-[#090b0d] px-4 flex items-center justify-between select-none">
      {/* Left: Brand Mark + Primary Nav Tabs (iTero layout) */}
      <div className="flex items-center h-full gap-1">
        <div className="flex items-center gap-2.5 pr-4 mr-2 border-r border-v-border/70">
          <img
            src="./icon-192.png"
            alt="Verdant.gg"
            className="h-7 w-7 rounded object-cover"
          />
          <span className="text-sm font-bold tracking-tight text-v-text">Verdant.gg</span>
        </div>

        <nav className="no-drag flex items-center h-full">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full px-4 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-v-text bg-v-accent/[0.08]'
                    : 'text-v-muted hover:text-v-text hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={active ? 'text-v-accent' : ''}>{item.icon}</span>
                  {item.badge && (
                    <span className="rounded bg-v-accent/20 px-1 py-0.2 text-[9px] font-bold text-v-accent font-mono">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-v-accent" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Utility Icons + Account Pill + Patch/Version + Window Controls */}
      <div className="no-drag flex items-center gap-3">
        {/* Live LCU / Gemini status dots */}
        <div className="hidden lg:flex items-center gap-2 text-[11px] text-v-muted pr-2 border-r border-v-border/70">
          <span
            className="inline-flex items-center gap-1.5"
            title={status.lcuConnected ? 'League Client Connected' : 'League Client Standby'}
          >
            <Radio
              className={`h-3 w-3 ${
                status.lcuConnected ? 'text-v-accent' : 'text-v-dim'
              }`}
            />
            {status.lcuConnected ? 'LCU Live' : 'LCU Idle'}
          </span>
          <span className="text-v-border">•</span>
          <span
            className="inline-flex items-center gap-1"
            title={status.geminiConfigured ? `Gemini Online (${status.geminiModel})` : 'Add Gemini API Key in Settings'}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                status.geminiConfigured ? 'bg-v-accent' : 'bg-v-dim'
              }`}
            />
            {status.geminiConfigured ? 'Gemini Online' : 'Gemini Offline'}
          </span>
        </div>

        {/* Utility Icons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenQr}
            className="relative flex h-8 w-8 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated transition-colors"
            title="Pair Phone Second-Screen (LAN QR)"
          >
            <QrCode className="h-4 w-4" />
            {status.mobileClientsConnected > 0 && (
              <span className="absolute -top-0.5 -right-0.5 h-3.5 min-w-[14px] rounded-full bg-v-accent px-1 text-[9px] font-bold text-[#042f2e] flex items-center justify-center font-mono">
                {status.mobileClientsConnected}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleOverlay}
            className="flex h-8 w-8 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated transition-colors"
            title="Toggle Compact Overlay (Ctrl+Shift+O)"
          >
            <Layers className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-8 w-8 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated transition-colors"
            title="Settings (GPU, API Keys, Auto-Push)"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* Connected Riot Account Pill (iTero top-right style) */}
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className="flex items-center gap-2.5 rounded-md bg-v-panel border border-v-border px-2.5 py-1 hover:border-v-border-strong transition-colors"
        >
          <div className="relative h-7 w-7 rounded-full overflow-hidden bg-v-elevated border border-v-border shrink-0">
            {profileIconUrl ? (
              <img src={profileIconUrl} alt={account?.gameName} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-v-dim">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
            <span
              className={`absolute bottom-0 right-0 h-2 w-2 rounded-full ring-1 ring-[#090b0d] ${
                account ? 'bg-v-accent' : 'bg-v-dim'
              }`}
            />
          </div>
          <div className="text-left leading-tight">
            <div className="text-xs font-semibold text-v-text flex items-center gap-1">
              {account ? (
                <>
                  <span>{account.gameName}</span>
                  <span className="text-v-muted font-normal">#{account.tagLine}</span>
                </>
              ) : (
                <span className="text-v-muted">Riot Sign In</span>
              )}
            </div>
            <div className="text-[10px] text-v-dim font-mono">
              Patch {status.patch} · v{status.appVersion}
            </div>
          </div>
        </button>

        {/* Frameless Desktop Window Controls */}
        {isElectron && (
          <div className="flex items-center gap-0.5 pl-1 border-l border-v-border/70">
            <button
              type="button"
              onClick={() => onWindowControl('minimize')}
              className="flex h-7 w-7 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated transition-colors"
              title="Minimize"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onWindowControl('maximize')}
              className="flex h-7 w-7 items-center justify-center rounded text-v-muted hover:text-v-text hover:bg-v-elevated transition-colors"
              title="Maximize"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onWindowControl('close')}
              className="flex h-7 w-7 items-center justify-center rounded text-v-muted hover:text-white hover:bg-v-loss/80 transition-colors"
              title="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
