import {
  Archive,
  Blocks,
  Brain,
  Code2,
  Film,
  Image as ImageIcon,
  KeyRound,
  MessageSquare,
  MoreHorizontal,
  Pin,
  PlugZap,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChatThread, WorkspaceView } from '../types/surge';
import { sortAndFilterThreads } from '../lib/threadActions';
import { playClickSound } from '../lib/soundEffects';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (threadId: string) => void;
  onCreateThread: () => void;
  onOpenThreadActions: (thread: ChatThread) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  configuredProviderCount: number;
  totalProviderCount: number;
  activeConnectionCount: number;
  activeMemoryCount: number;
  onOpenMemory: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  mobileLabel?: string;
  mobileSubtitle: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'chat', label: 'AI Chat', mobileSubtitle: 'Multi-model chat', icon: MessageSquare },
  { id: 'apps', label: 'App Studio', mobileSubtitle: 'Build live apps', icon: Code2 },
  { id: 'images', label: 'Image Studio', mobileSubtitle: 'Create visuals', icon: ImageIcon },
  { id: 'videos', label: 'Video Studio', mobileSubtitle: 'Render clips', icon: Film },
  { id: 'plugins', label: 'Plugins', mobileSubtitle: 'Web & tools', icon: Blocks },
  {
    id: 'connections',
    label: 'Connect & MCP',
    mobileLabel: 'Connect & MCP',
    mobileSubtitle: 'MCP, Roblox & AIs',
    icon: PlugZap,
  },
  {
    id: 'providers',
    label: 'API Keys & Models',
    mobileLabel: 'Keys & Models',
    mobileSubtitle: 'Model secrets',
    icon: KeyRound,
  },
];

export function Sidebar({
  activeView,
  onSelectView,
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onOpenThreadActions,
  mobileOpen,
  onCloseMobile,
  configuredProviderCount,
  totalProviderCount,
  activeConnectionCount,
  activeMemoryCount,
  onOpenMemory,
  onOpenSettings,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [threadScope, setThreadScope] = useState<'active' | 'archived'>('active');

  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  const activeThreads = sortAndFilterThreads(threads, { archivedOnly: false });
  const archivedThreads = sortAndFilterThreads(threads, { archivedOnly: true });
  const effectiveScope = archivedThreads.length === 0 ? 'active' : threadScope;
  const visibleThreads = sortAndFilterThreads(threads, {
    query: searchQuery,
    archivedOnly: effectiveScope === 'archived',
  });

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
  };

  const makeThreadHoldHandlers = (thread: ChatThread, closeMobileOnSelect: boolean) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      clearHoldTimer();
      suppressNextClickRef.current = false;
      holdStartRef.current = { x: e.clientX, y: e.clientY };
      holdTimerRef.current = window.setTimeout(() => {
        suppressNextClickRef.current = true;
        holdTimerRef.current = null;
        playClickSound();
        onOpenThreadActions(thread);
      }, 420);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!holdStartRef.current || holdTimerRef.current === null) return;
      const dx = Math.abs(e.clientX - holdStartRef.current.x);
      const dy = Math.abs(e.clientY - holdStartRef.current.y);
      if (dx > 8 || dy > 8) {
        clearHoldTimer();
      }
    },
    onPointerUp: () => {
      clearHoldTimer();
    },
    onPointerCancel: () => {
      clearHoldTimer();
    },
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      clearHoldTimer();
      playClickSound();
      onOpenThreadActions(thread);
    },
    onClick: () => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      playClickSound();
      onSelectThread(thread.id);
      onSelectView('chat');
      if (closeMobileOnSelect) {
        onCloseMobile();
      }
    },
  });

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">
        <aside className="flex h-full w-[256px] flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onSelectView('chat');
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-zinc-500 rounded-lg p-1"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg overflow-hidden border border-zinc-200 bg-zinc-950 dark:border-zinc-700">
                <img
                  src="/assets/aistudio/Neon_AI_Chatbot_S_Emblem_aca901e5.png"
                  alt="SurgeAI emblem"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="font-display text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                SurgeAI
              </span>
            </button>
          </div>

          <div className="p-3.5">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onCreateThread();
                onSelectView('chat');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>New Chat</span>
            </button>
          </div>

          <nav aria-label="Workspace Studios" className="px-3 space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onSelectView(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-white'
                      : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'providers' && (
                    <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                      {configuredProviderCount}/{totalProviderCount}
                    </span>
                  )}
                  {item.id === 'connections' && (
                    <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                      {activeConnectionCount}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenMemory();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100 whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Brain className="h-4 w-4 shrink-0" />
                <span className="truncate">One Memory</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                {activeMemoryCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenSettings();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100 whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Settings className="h-4 w-4 shrink-0" />
                <span className="truncate">Settings</span>
              </span>
            </button>
          </nav>

          <div className="my-3 border-t border-zinc-200 dark:border-zinc-800" />

          <div className="flex flex-1 flex-col overflow-hidden px-3 pb-3">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Recent Threads
              </span>
              <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
                {activeThreads.length}
              </span>
            </div>

            {archivedThreads.length > 0 && (
              <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setThreadScope('active');
                  }}
                  className={`rounded-lg py-1 text-[11px] font-semibold transition-colors ${
                    effectiveScope === 'active'
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Active ({activeThreads.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setThreadScope('archived');
                  }}
                  className={`rounded-lg py-1 text-[11px] font-semibold transition-colors ${
                    effectiveScope === 'archived'
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Archived ({archivedThreads.length})
                </button>
              </div>
            )}

            <div className="relative mb-2.5 px-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter threads..."
                aria-label="Filter chat threads"
                className="w-full rounded-xl border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="flex-1 space-y-0.5 overflow-y-auto pr-1">
              {visibleThreads.length === 0 ? (
                <p className="px-2 py-4 text-xs text-zinc-500 dark:text-zinc-400">
                  {effectiveScope === 'archived' ? 'No archived threads.' : 'No matching threads.'}
                </p>
              ) : (
                visibleThreads.map((thread) => {
                  const isSelected = activeView === 'chat' && thread.id === activeThreadId;
                  return (
                    <div
                      key={thread.id}
                      className={`group flex items-center justify-between rounded-xl px-2.5 py-1.5 text-sm transition-colors ${
                        isSelected
                          ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-600 hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        {...makeThreadHoldHandlers(thread, false)}
                        title="Click to open · Hold or right-click for actions"
                        className="flex flex-1 min-w-0 items-center gap-1.5 truncate text-left text-xs font-medium py-1 select-none focus-visible:outline-2 focus-visible:outline-zinc-500 rounded"
                      >
                        {thread.pinned && <Pin className="h-3 w-3 shrink-0 text-zinc-500 dark:text-zinc-400" />}
                        {thread.archived && <Archive className="h-3 w-3 shrink-0 text-zinc-400" />}
                        <span className="truncate">{thread.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          onOpenThreadActions(thread);
                        }}
                        aria-label={`Thread actions for ${thread.title}`}
                        className="ml-1 rounded p-1 text-zinc-400 opacity-0 transition-opacity hover:bg-zinc-200 hover:text-zinc-900 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Distinct Mobile Workspace Bottom Sheet (3 Lines Menu) */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation sheet"
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
        >
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={() => {
              playClickSound();
              onCloseMobile();
            }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />

          <div className="relative z-10 flex max-h-[86vh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            {/* Grab Handle & Sheet Header */}
            <div className="px-4 pt-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl overflow-hidden border border-zinc-200 bg-zinc-950 dark:border-zinc-700">
                    <img
                      src="/assets/aistudio/Neon_AI_Chatbot_S_Emblem_aca901e5.png"
                      alt="SurgeAI emblem"
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                      SurgeAI
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      Workspace &amp; History
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onCreateThread();
                      onSelectView('chat');
                      onCloseMobile();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>New Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onCloseMobile();
                    }}
                    aria-label="Close navigation menu"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Body: 2-Column Studio Tiles + One Memory + Settings + Recent Threads */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div>
                <div className="mb-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Studios
                </div>
                <nav aria-label="Mobile workspace studios" className="grid grid-cols-2 gap-2.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    const subtitle =
                      item.id === 'providers'
                        ? `${configuredProviderCount}/${totalProviderCount} ready`
                        : item.id === 'connections'
                          ? `${activeConnectionCount} connected`
                          : item.mobileSubtitle;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          onSelectView(item.id);
                          onCloseMobile();
                        }}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-[60px] items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                          isActive
                            ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800'
                            : 'border-zinc-200 bg-zinc-50/80 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isActive
                              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                              : 'bg-white text-zinc-700 border border-zinc-200 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-200'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {item.mobileLabel ?? item.label}
                          </div>
                          <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                            {subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onOpenMemory();
                      onCloseMobile();
                    }}
                    className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3 text-left hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:bg-zinc-800"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <Brain className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        One Memory
                      </span>
                      <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {activeMemoryCount} active
                      </span>
                    </span>
                  </button>
                </nav>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onOpenSettings();
                    onCloseMobile();
                  }}
                  className="mt-2.5 flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 px-3.5 py-2.5 text-left hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <Settings className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Settings
                      </span>
                      <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {archivedThreads.length > 0
                          ? `Theme, sound · ${archivedThreads.length} archived`
                          : 'Theme, sound & defaults'}
                      </span>
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
                    Open
                  </span>
                </button>
              </div>

              {/* Recent Chats Section with Hold-Click Actions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Recent Threads
                  </span>
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    Hold thread for actions
                  </span>
                </div>

                {archivedThreads.length > 0 && (
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setThreadScope('active');
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        effectiveScope === 'active'
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Active ({activeThreads.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setThreadScope('archived');
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        effectiveScope === 'archived'
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      Archived ({archivedThreads.length})
                    </button>
                  </div>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter threads..."
                    aria-label="Filter mobile chat threads"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
                  {visibleThreads.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-zinc-500 dark:text-zinc-400">
                      {effectiveScope === 'archived'
                        ? 'No archived threads.'
                        : 'No matching threads.'}
                    </p>
                  ) : (
                    visibleThreads.map((thread) => {
                      const isSelected = activeView === 'chat' && thread.id === activeThreadId;
                      return (
                        <div
                          key={thread.id}
                          className={`flex min-h-[48px] items-center justify-between px-3.5 py-1.5 ${
                            isSelected ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                          }`}
                        >
                          <button
                            type="button"
                            {...makeThreadHoldHandlers(thread, true)}
                            className={`flex flex-1 min-w-0 items-center gap-2 truncate text-left text-sm font-medium py-1.5 select-none ${
                              isSelected
                                ? 'text-zinc-950 dark:text-white'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {thread.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />}
                            {thread.archived && <Archive className="h-3.5 w-3.5 shrink-0 text-zinc-400" />}
                            <span className="truncate">{thread.title}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              onOpenThreadActions(thread);
                            }}
                            aria-label={`Thread actions for ${thread.title}`}
                            className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
