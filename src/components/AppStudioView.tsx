import {
  AlertCircle,
  Brain,
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  Eye,
  Hammer,
  Loader2,
  Monitor,
  Palette,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type {
  GeneratedApp,
  IntelligenceMode,
  ModelSpec,
  ProviderStatus,
  StylePreset,
} from '../types/surge';
import { formatModelName, getModelById } from '../lib/models';
import { INTELLIGENCE_MODES } from '../lib/modesAndStyles';
import { playClickSound, playModeSound, playSendSound } from '../lib/soundEffects';

interface AppStudioViewProps {
  apps: GeneratedApp[];
  activeAppId: string;
  onSelectApp: (id: string) => void;
  onCreateOrUpdateApp: (prompt: string, buildType: 'new' | 'refine') => Promise<void>;
  onUpdateAppHtml: (id: string, html: string) => void;
  onDeleteApp: (id: string) => void;
  providers: ProviderStatus[];
  customModels?: ModelSpec[];
  selectedModelId: string;
  onChangeModel: (modelId: string) => void;
  appMode: IntelligenceMode;
  onChangeAppMode: (mode: IntelligenceMode) => void;
  styles: StylePreset[];
  activeStyleId: string;
  onOpenStylesModal: () => void;
  isGenerating: boolean;
  error: string | null;
  onDismissError: () => void;
}

const MODE_ICONS: Record<IntelligenceMode, typeof Zap> = {
  fast: Zap,
  build: Hammer,
  smart: Brain,
  pro: Cpu,
  ultra: Sparkles,
};

const APP_IDEAS = [
  'Interactive unit economics and SaaS MRR growth simulator with chart bars',
  'Kanban sprint board with drag-free status buttons, priority selector, and local save',
  'Color contrast WCAG accessibility checker with live foreground/background pickers',
];

export function AppStudioView({
  apps,
  activeAppId,
  onSelectApp,
  onCreateOrUpdateApp,
  onUpdateAppHtml,
  onDeleteApp,
  providers,
  customModels = [],
  selectedModelId,
  onChangeModel,
  appMode,
  onChangeAppMode,
  styles,
  activeStyleId,
  onOpenStylesModal,
  isGenerating,
  error,
  onDismissError,
}: AppStudioViewProps) {
  const [prompt, setPrompt] = useState('');
  const [buildMode, setBuildMode] = useState<'new' | 'refine'>('new');
  const [viewTab, setViewTab] = useState<'preview' | 'code'>('preview');
  const [deviceFrame, setDeviceFrame] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);

  const activeApp = apps.find((a) => a.id === activeAppId) ?? apps[0];
  const activeStyle = styles.find((s) => s.id === activeStyleId) ?? styles[0];
  const selectedModelSpec =
    customModels.find((m) => m.id === selectedModelId) ?? getModelById(selectedModelId);
  const chatProviders = providers.filter((p) =>
    p.models.some((m) => m.modalities.includes('chat') || m.modalities.includes('apps')),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    playSendSound();
    const text = prompt.trim();
    setPrompt('');
    await onCreateOrUpdateApp(text, buildMode);
  };

  const handleCopy = async () => {
    if (!activeApp) return;
    playClickSound();
    try {
      await navigator.clipboard.writeText(activeApp.html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    if (!activeApp) return;
    playClickSound();
    const blob = new Blob([activeApp.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeApp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'surge-app'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col lg:flex-row overflow-hidden bg-[#FAFAFA] dark:bg-[#09090B]">
      {/* Left Builder Panel */}
      <section
        aria-label="App Builder Controls"
        className="flex w-full lg:w-[348px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113] overflow-y-auto"
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Build an App
            </h2>
            <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 truncate max-w-[160px]">
              {formatModelName(selectedModelSpec) || selectedModelId}
            </span>
          </div>

          <div className="mb-3 flex rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setBuildMode('new');
              }}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                buildMode === 'new'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              New App
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setBuildMode('refine');
              }}
              disabled={!activeApp}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 ${
                buildMode === 'refine'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Refine Current
            </button>
          </div>

          {/* Model + Intelligence Mode + Style */}
          <div className="mb-3 space-y-2">
            <div>
              <label htmlFor="app-builder-model" className="sr-only">
                App Builder AI Model
              </label>
              <select
                id="app-builder-model"
                value={selectedModelId}
                onChange={(e) => {
                  playClickSound();
                  onChangeModel(e.target.value);
                }}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {customModels.length > 0 && (
                  <optgroup label="Connected Custom AIs">
                    {customModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatModelName(m)}
                      </option>
                    ))}
                  </optgroup>
                )}
                {chatProviders.map((provider) => (
                  <optgroup key={provider.id} label={`${provider.name}${provider.configured ? ' (Ready)' : ''}`}>
                    {provider.models
                      .filter((m) => m.modalities.includes('chat') || m.modalities.includes('apps'))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {formatModelName(m)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div
              role="group"
              aria-label="App intelligence mode"
              className="grid grid-cols-5 items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {INTELLIGENCE_MODES.map((m, idx) => {
                const Icon = MODE_ICONS[m.id];
                const active = appMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playModeSound(idx);
                      onChangeAppMode(m.id);
                    }}
                    aria-pressed={active}
                    title={m.shortDesc}
                    className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:text-xs ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenStylesModal();
              }}
              className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Palette className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
                <span className="truncate">Style: {activeStyle?.name ?? 'Clean Daylight & Zinc'}</span>
              </span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">Change</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label htmlFor="app-builder-prompt" className="sr-only">
              Describe the application to build
            </label>
            <textarea
              id="app-builder-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder={
                buildMode === 'refine'
                  ? 'Describe changes to apply to the active app...'
                  : 'Describe the interactive app you want to build...'
              }
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating App...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{buildMode === 'refine' ? 'Apply Refinement' : 'Generate App'}</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onDismissError();
                }}
                className="underline shrink-0"
              >
                Close
              </button>
            </div>
          )}

          <div className="mt-4 space-y-1.5">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Quick Prompts
            </span>
            {APP_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => {
                  playClickSound();
                  setBuildMode('new');
                  setPrompt(idea);
                }}
                className="block w-full rounded-xl border border-zinc-200 px-2.5 py-2 text-left text-xs text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800/70 dark:hover:text-white"
              >
                {idea}
              </button>
            ))}
          </div>
        </div>

        {/* Saved Apps List */}
        <div className="p-4 flex-1">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Saved Apps
            </span>
            <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500">
              {apps.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {apps.map((app) => {
              const selected = activeApp?.id === app.id;
              return (
                <div
                  key={app.id}
                  className={`group flex items-center justify-between rounded-xl border px-3 py-2 transition-colors ${
                    selected
                      ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-800/80'
                      : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onSelectApp(app.id);
                    }}
                    className="flex-1 truncate text-left"
                  >
                    <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {app.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {getModelById(app.modelId)?.label ?? app.modelId}
                    </div>
                  </button>
                  {apps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onDeleteApp(app.id);
                      }}
                      aria-label={`Delete app ${app.title}`}
                      className="ml-2 rounded p-1 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Preview / Code Workspace */}
      <section className="flex flex-1 flex-col overflow-hidden bg-[#FAFAFA] dark:bg-[#09090B]">
        {activeApp ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="min-w-0">
                <h3 className="truncate font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {activeApp.title}
                </h3>
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {activeApp.summary}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setViewTab('preview');
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      viewTab === 'preview'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setViewTab('code');
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                      viewTab === 'code'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Code</span>
                  </button>
                </div>

                {viewTab === 'preview' && (
                  <div className="hidden sm:flex rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setDeviceFrame('desktop');
                      }}
                      aria-label="Desktop preview width"
                      className={`rounded-lg p-1.5 ${
                        deviceFrame === 'desktop'
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setDeviceFrame('mobile');
                      }}
                      aria-label="Mobile preview width"
                      className={`rounded-lg p-1.5 ${
                        deviceFrame === 'mobile'
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex h-8 items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export HTML</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex justify-center">
              {viewTab === 'preview' ? (
                <div
                  className={`h-full min-h-[480px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs transition-all dark:border-zinc-800 ${
                    deviceFrame === 'mobile' ? 'w-[390px]' : 'w-full'
                  }`}
                >
                  <iframe
                    title={`Live preview of ${activeApp.title}`}
                    srcDoc={activeApp.html}
                    sandbox="allow-scripts"
                    className="h-full w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
                  <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2 text-xs text-zinc-400">
                    <span className="font-mono">index.html — Live Editable Source</span>
                    <span className="font-mono tabular-nums">
                      {activeApp.html.split('\n').length} lines
                    </span>
                  </div>
                  <textarea
                    aria-label="Editable HTML source code"
                    value={activeApp.html}
                    onChange={(e) => onUpdateAppHtml(activeApp.id, e.target.value)}
                    spellCheck={false}
                    className="flex-1 resize-none bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <Plus className="h-8 w-8 text-zinc-500 dark:text-zinc-400 mb-3" />
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              Describe an application on the left to build your first live app.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
