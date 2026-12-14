import {
  Blocks,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Hammer,
  Palette,
  Search,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  IntelligenceMode,
  McpServerConfig,
  ModelSpec,
  PluginDefinition,
  ProviderId,
  ProviderStatus,
  StylePreset,
} from '../types/surge';
import { filterAndSortModels, formatModelName, getProviderMeta } from '../lib/models';
import { INTELLIGENCE_MODES, getModeSpec } from '../lib/modesAndStyles';
import { playClickSound, playModeSound } from '../lib/soundEffects';

export type AllInOneTab = 'hub' | 'models' | 'styles' | 'tools';

interface ModelModePopoverProps {
  open: boolean;
  onClose: () => void;
  models: ModelSpec[];
  providers: ProviderStatus[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  favoriteModelIds: string[];
  onToggleFavoriteModel: (modelId: string) => void;
  currentMode: IntelligenceMode;
  onChangeMode: (mode: IntelligenceMode) => void;
  styles: StylePreset[];
  activeStyle?: StylePreset;
  onSelectStyle: (styleId: string) => void;
  onOpenStylesModal: () => void;
  plugins: PluginDefinition[];
  activePluginIds: string[];
  onTogglePlugin: (pluginId: string) => void;
  mcpServers: McpServerConfig[];
  activeMcpServerIds: string[];
  onToggleMcpServer: (serverId: string) => void;
  onOpenConnections: (tab?: 'mcp' | 'roblox' | 'ais' | 'files') => void;
  activeMemoryCount: number;
  onOpenMemoryModal: () => void;
  initialTab?: AllInOneTab;
}

const MODE_ICONS: Record<IntelligenceMode, typeof Zap> = {
  fast: Zap,
  build: Hammer,
  smart: Brain,
  pro: Cpu,
  ultra: Sparkles,
};

const PROVIDER_FILTERS: Array<{ id: 'all' | ProviderId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Custom AI' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'openai', label: 'ChatGPT' },
  { id: 'anthropic', label: 'Claude' },
  { id: 'xai', label: 'Grok' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'mistral', label: 'Mistral' },
  { id: 'perplexity', label: 'Sonar' },
  { id: 'groq', label: 'Llama' },
  { id: 'openrouter', label: 'Qwen' },
  { id: 'cohere', label: 'Cohere' },
];

export function ModelModePopover({
  open,
  onClose,
  models,
  providers,
  selectedModelId,
  onSelectModel,
  favoriteModelIds,
  onToggleFavoriteModel,
  currentMode,
  onChangeMode,
  styles,
  activeStyle,
  onSelectStyle,
  onOpenStylesModal,
  plugins,
  activePluginIds,
  onTogglePlugin,
  mcpServers,
  activeMcpServerIds,
  onToggleMcpServer,
  onOpenConnections,
  activeMemoryCount,
  onOpenMemoryModal,
  initialTab = 'hub',
}: ModelModePopoverProps) {
  const [tab, setTab] = useState<AllInOneTab>(initialTab);
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | ProviderId>('all');
  const [placement, setPlacement] = useState<{ direction: 'up' | 'down'; maxHeight: number }>({
    direction: 'up',
    maxHeight: 380,
  });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQuery('');
      setProviderFilter('all');
      const anchor = dialogRef.current?.parentElement;
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        const spaceAbove = Math.floor(rect.top - 72);
        const spaceBelow = Math.floor(window.innerHeight - rect.bottom - 16);
        if (spaceAbove >= 280 || spaceAbove >= spaceBelow) {
          setPlacement({
            direction: 'up',
            maxHeight: Math.min(430, Math.max(210, spaceAbove)),
          });
        } else {
          setPlacement({
            direction: 'down',
            maxHeight: Math.min(430, Math.max(210, spaceBelow)),
          });
        }
      }
      if (initialTab === 'models') {
        setTimeout(() => searchInputRef.current?.focus(), 20);
      }
    }
  }, [open, initialTab]);

  if (!open) return null;

  const configuredIds = new Set<string>(
    providers.filter((p) => p.configured).map((p) => p.id),
  );
  if (models.some((m) => m.provider === 'custom')) {
    configuredIds.add('custom');
  }
  const providerScoped =
    providerFilter === 'all'
      ? models
      : models.filter((m) => m.provider === providerFilter);
  const filteredModels = filterAndSortModels(
    providerScoped,
    query,
    favoriteModelIds,
    configuredIds,
  );
  const activeModeSpec = getModeSpec(currentMode);
  const activeModel = models.find((m) => m.id === selectedModelId) ?? models[0];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label="All-in-One mode, model, style, and tool selector"
      style={{ maxHeight: `${placement.maxHeight}px` }}
      className={`absolute left-0 right-0 sm:left-auto sm:right-0 sm:w-[410px] z-40 flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#141416] ${
        placement.direction === 'up' ? 'bottom-full mb-2.5' : 'top-full mt-2.5'
      }`}
    >
      {/* Hub View: Modes + Clean Navigation Rows */}
      {tab === 'hub' && (
        <div className="overflow-y-auto p-3.5 space-y-3">
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Intelligence Mode
              </span>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {activeModeSpec.shortDesc}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {INTELLIGENCE_MODES.map((m, idx) => {
                const Icon = MODE_ICONS[m.id];
                const active = currentMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playModeSound(idx);
                      onChangeMode(m.id);
                    }}
                    aria-pressed={active}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/50 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('models');
                setTimeout(() => searchInputRef.current?.focus(), 20);
              }}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
            >
              <div className="min-w-0 pr-2">
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">AI Models</div>
                <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatModelName(activeModel)}
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 shrink-0">
                <span>All {models.length}</span>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('styles');
              }}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Palette className="h-4 w-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Output Style
                  </div>
                  <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {activeStyle?.name ?? 'Balanced'}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('tools');
              }}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Blocks className="h-4 w-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Tools, MCP &amp; Memory
                  </div>
                  <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {activePluginIds.length} plugins · {activeMcpServerIds.length} MCP · {activeMemoryCount} memories
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Models View (Clean Back header, Search, Wrap-fit Provider Filters, Spacious Rows) */}
      {tab === 'models' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-3.5 py-2 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('hub');
              }}
              className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4 text-zinc-500" />
              <span>Back to {activeModeSpec.label}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onClose();
                onOpenConnections('ais');
              }}
              className="text-xs font-semibold text-zinc-900 underline underline-offset-2 hover:opacity-80 dark:text-zinc-100"
            >
              + Connect Any AI
            </button>
          </div>

          <div className="shrink-0 px-3.5 pt-2.5 pb-2 space-y-2">
            <div className="flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-1.5 focus-within:ring-2 focus-within:ring-zinc-400/40 dark:bg-zinc-900">
              <Search className="h-4 w-4 text-zinc-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search models..."
                aria-label="Search AI models"
                className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            {/* Clean wrapping provider filter chips — zero clipped pills */}
            <div className="flex flex-wrap items-center gap-1">
              {PROVIDER_FILTERS.map((p) => {
                const active = providerFilter === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setProviderFilter(p.id);
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Model List */}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2.5 divide-y divide-zinc-100/80 dark:divide-zinc-800/70">
            {filteredModels.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No models matched &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filteredModels.map((model) => {
                const isSelected = model.id === selectedModelId;
                const isFav = favoriteModelIds.includes(model.id);
                const isReady = configuredIds.has(model.provider);
                const providerMeta = getProviderMeta(model.provider);
                return (
                  <div
                    key={model.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'bg-zinc-100 dark:bg-zinc-800'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectModel(model.id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          <span className="truncate">{model.label}</span>
                          {model.variant && (
                            <>
                              <span className="text-zinc-400" aria-hidden="true">
                                ·
                              </span>
                              <span className="truncate font-normal text-zinc-500 dark:text-zinc-400">
                                {model.variant}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {model.provider === 'custom'
                            ? 'Custom Connected AI'
                            : providerMeta?.name ?? model.provider}{' '}
                          · {model.contextWindow}
                          {isReady ? ' · Ready' : ''}
                        </div>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-zinc-900 dark:text-zinc-100 shrink-0" />}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          onToggleFavoriteModel(model.id);
                        }}
                        aria-label={isFav ? `Unpin ${model.label}` : `Pin ${model.label}`}
                        aria-pressed={isFav}
                        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200 hover:text-amber-500 dark:hover:bg-zinc-700"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            isFav ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Styles View */}
      {tab === 'styles' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-3.5 py-2 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('hub');
              }}
              className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4 text-zinc-500" />
              <span>Back to {activeModeSpec.label}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onClose();
                onOpenStylesModal();
              }}
              className="text-xs font-semibold text-zinc-900 underline underline-offset-2 hover:opacity-80 dark:text-zinc-100"
            >
              Create Custom
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
            {styles.map((style) => {
              const selected = style.id === activeStyle?.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onSelectStyle(style.id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800'
                      : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {style.name}
                    </div>
                    <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {style.description}
                    </div>
                  </div>
                  {selected && <Check className="h-4 w-4 text-zinc-900 dark:text-zinc-100 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tools, MCP & One Memory View */}
      {tab === 'tools' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-3.5 py-2 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('hub');
              }}
              className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4 text-zinc-500" />
              <span>Back to {activeModeSpec.label}</span>
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onClose();
                  onOpenConnections('mcp');
                }}
                className="text-xs font-semibold text-zinc-900 underline underline-offset-2 hover:opacity-80 dark:text-zinc-100"
              >
                Manage MCP
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onClose();
                  onOpenMemoryModal();
                }}
                className="text-xs font-semibold text-zinc-900 underline underline-offset-2 hover:opacity-80 dark:text-zinc-100"
              >
                Memory ({activeMemoryCount})
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            <div>
              <div className="mb-1.5 px-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                MCP Servers
              </div>
              <div className="space-y-1.5">
                {mcpServers.map((srv) => {
                  const enabled = activeMcpServerIds.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onToggleMcpServer(srv.id);
                      }}
                      aria-pressed={enabled}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                        enabled
                          ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800'
                          : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {srv.name}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {srv.tools.length} tools · {srv.url}
                        </div>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
                          enabled
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {enabled ? 'On' : 'Off'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 px-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Plugins
              </div>
              <div className="space-y-1.5">
                {plugins.map((plugin) => {
                  const enabled = activePluginIds.includes(plugin.id);
                  return (
                    <button
                      key={plugin.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onTogglePlugin(plugin.id);
                      }}
                      aria-pressed={enabled}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                        enabled
                          ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800'
                          : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {plugin.name}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {plugin.description}
                        </div>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
                          enabled
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {enabled ? 'On' : 'Off'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
