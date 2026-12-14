import { Menu, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import type { WorkspaceView } from '../types/surge';
import { playClickSound } from '../lib/soundEffects';

interface TopBarProps {
  activeView: WorkspaceView;
  isDark: boolean;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenMobileNav: () => void;
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  chat: 'AI Chat',
  apps: 'App Studio',
  images: 'Image Studio',
  videos: 'Video Studio',
  plugins: 'Plugins',
  connections: 'Connect & MCP',
  providers: 'API Keys & Models',
};

export function TopBar({
  activeView,
  isDark,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  onOpenMobileNav,
}: TopBarProps) {
  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 lg:px-6 dark:border-zinc-800 dark:bg-[#09090B]">
      {/* Left: Mobile Menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            onOpenMobileNav();
          }}
          aria-label="Open navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2 text-sm whitespace-nowrap shrink-0">
          <span className="font-medium text-zinc-400 dark:text-zinc-500 hidden sm:inline">
            SurgeAI
          </span>
          <span className="text-zinc-300 dark:text-zinc-700 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {VIEW_LABELS[activeView]}
          </h1>
        </div>
      </div>

      {/* Right: Sound & Light/Dark Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute click sounds' : 'Enable click sounds'}
          className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            soundEnabled
              ? 'border-zinc-300 bg-zinc-100 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'
              : 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{soundEnabled ? 'Sound' : 'Muted'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playClickSound();
            onToggleTheme();
          }}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5 text-zinc-300" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-zinc-700" />
          )}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}
