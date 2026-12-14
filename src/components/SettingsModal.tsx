import {
  ArchiveRestore,
  Brain,
  Download,
  KeyRound,
  Moon,
  Palette,
  PlugZap,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChatThread, IntelligenceMode, WorkspaceView } from '../types/surge';
import { INTELLIGENCE_MODES } from '../lib/modesAndStyles';
import { getModelById, formatModelName } from '../lib/models';
import { playClickSound, playModeSound, playSuccessSound } from '../lib/soundEffects';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  isDark: boolean;
  onToggleTheme: (dark: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  defaultMode: IntelligenceMode;
  onChangeDefaultMode: (mode: IntelligenceMode) => void;
  archivedThreads: ChatThread[];
  onUnarchiveThread: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
  onExportAllChats: () => void;
  onResetWorkspace: () => void;
  configuredProviderCount: number;
  totalProviderCount: number;
  activeMemoryCount: number;
  onNavigateView: (view: WorkspaceView) => void;
  onOpenMemory: () => void;
  onOpenStyles: () => void;
}

export function SettingsModal({
  open,
  onClose,
  isDark,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  defaultMode,
  onChangeDefaultMode,
  archivedThreads,
  onUnarchiveThread,
  onDeleteThread,
  onExportAllChats,
  onResetWorkspace,
  configuredProviderCount,
  totalProviderCount,
  activeMemoryCount,
  onNavigateView,
  onOpenMemory,
  onOpenStyles,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workspace settings"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#141416]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
              <Settings className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Settings
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Theme, sound feedback, defaults, and archived conversations
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              onClose();
            }}
            aria-label="Close settings dialog"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Appearance & Sound */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Appearance &amp; Audio
            </h3>

            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Color Theme
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Switch between monochrome Light and Dark workspace
                  </div>
                </div>
                <div className="flex rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-950 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onToggleTheme(false);
                    }}
                    aria-pressed={!isDark}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      !isDark
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onToggleTheme(true);
                    }}
                    aria-pressed={isDark}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>Dark</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Interface Sounds
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Click tones and completion chimes across studios
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label="Toggle interface sounds"
                  onClick={() => onToggleSound(!soundEnabled)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    soundEnabled
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>{soundEnabled ? 'Enabled' : 'Muted'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Default Mode & Quick Workspace Links */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              AI Preferences &amp; Connections
            </h3>

            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Default Mode for New Chats
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Applied whenever you start a new conversation
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-950">
                  {INTELLIGENCE_MODES.map((m, idx) => {
                    const active = defaultMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          playModeSound(idx);
                          onChangeDefaultMode(m.id);
                        }}
                        aria-pressed={active}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onClose();
                    onNavigateView('connections');
                  }}
                  className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <PlugZap className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">Connect &amp; MCP</span>
                  </span>
                  <span className="text-[11px] text-zinc-500 shrink-0">Servers &amp; AIs</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onClose();
                    onNavigateView('providers');
                  }}
                  className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <KeyRound className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">API Keys</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                    {configuredProviderCount}/{totalProviderCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onClose();
                    onOpenMemory();
                  }}
                  className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Brain className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">One Memory</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                    {activeMemoryCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onClose();
                    onOpenStyles();
                  }}
                  className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Palette className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">Output Styles</span>
                  </span>
                  <span className="text-[11px] text-zinc-500 shrink-0">Edit</span>
                </button>
              </div>
            </div>
          </section>

          {/* Archived Threads */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Archived Threads
              </h3>
              <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                {archivedThreads.length}
              </span>
            </div>

            {archivedThreads.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 px-4 py-5 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                No archived threads yet. Hold-click any thread in Recent Threads to archive it here.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
                {archivedThreads.map((thread) => {
                  const modelLabel = formatModelName(getModelById(thread.modelId)) || thread.modelId;
                  return (
                    <div
                      key={thread.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {thread.title}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {modelLabel} · {thread.messages.length} messages
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playSuccessSound();
                            onUnarchiveThread(thread.id);
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                        >
                          <ArchiveRestore className="h-3.5 w-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onDeleteThread(thread.id);
                          }}
                          aria-label={`Permanently delete archived thread ${thread.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-500 hover:text-red-500 dark:border-zinc-700 dark:bg-zinc-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Data Management */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Workspace Data
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <button
                type="button"
                onClick={() => {
                  playSuccessSound();
                  onExportAllChats();
                }}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export All Chats (.json)</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-600 dark:text-zinc-300">
                    Reset threads &amp; preferences?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onResetWorkspace();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="h-8 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setConfirmReset(false);
                    }}
                    className="h-8 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setConfirmReset(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-red-400 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Workspace</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
