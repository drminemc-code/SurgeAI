import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCode2,
  FolderTree,
  Gamepad2,
  Loader2,
  MessageSquare,
  Play,
  PlugZap,
  RefreshCw,
  Send,
  Terminal,
  Unplug,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEMO_ROBLOX_HEARTBEAT,
  ROBLOX_HELPFUL_PRESETS,
  createRandomRobloxChannelId,
  generateRobloxPluginLuau,
  validateRobloxChannelId,
  type RobloxHelpfulPreset,
} from '../lib/robloxBridge';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';
import type { RobloxStudioSessionState } from '../types/surge';

interface RobloxStudioPanelProps {
  channelId: string;
  onChangeChannelId: (nextChannelId: string) => void;
  onUsePresetInChat: (prompt: string) => void;
  robloxMcpActive: boolean;
  onToggleRobloxMcp: () => void;
}

type PresetCategory = 'All' | RobloxHelpfulPreset['category'];

const PRESET_CATEGORIES: PresetCategory[] = [
  'All',
  'Systems',
  'Movement',
  'World',
  'UI & Economy',
];

export function RobloxStudioPanel({
  channelId,
  onChangeChannelId,
  onUsePresetInChat,
  robloxMcpActive,
  onToggleRobloxMcp,
}: RobloxStudioPanelProps) {
  const [state, setState] = useState<RobloxStudioSessionState | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [channelInput, setChannelInput] = useState(channelId);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pluginPreviewOpen, setPluginPreviewOpen] = useState(false);
  const [category, setCategory] = useState<PresetCategory>('All');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Quick custom script / Luau sender
  const [customMode, setCustomMode] = useState<'create_script' | 'run_luau'>('create_script');
  const [customName, setCustomName] = useState('CoinCollector');
  const [customScriptType, setCustomScriptType] = useState<'Script' | 'LocalScript' | 'ModuleScript'>('Script');
  const [customParentPath, setCustomParentPath] = useState('ServerScriptService');
  const [customCode, setCustomCode] = useState(
    `local Players = game:GetService("Players")\nprint("SurgeAI bridge script ready for", #Players:GetPlayers(), "players")`,
  );

  useEffect(() => {
    setChannelInput(channelId);
  }, [channelId]);

  const bridgeOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const pluginLuau = useMemo(
    () =>
      generateRobloxPluginLuau({
        bridgeOrigin,
        channelId,
      }),
    [bridgeOrigin, channelId],
  );

  const fetchState = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingState(true);
      try {
        const resp = await fetch(
          `/api/roblox/state?channelId=${encodeURIComponent(channelId)}`,
        );
        if (resp.ok) {
          const data = (await resp.json()) as RobloxStudioSessionState;
          setState(data);
        }
      } catch {
        // Ignore transient network poll error
      } finally {
        if (!silent) setLoadingState(false);
      }
    },
    [channelId],
  );

  useEffect(() => {
    void fetchState(false);
    const timer = window.setInterval(() => {
      void fetchState(true);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [fetchState]);

  const copyText = async (key: string, text: string) => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleApplyChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateRobloxChannelId(channelInput);
    if (!check.valid) {
      setChannelError(check.error || 'Invalid Bridge Channel ID.');
      return;
    }
    setChannelError(null);
    playSuccessSound();
    onChangeChannelId(check.channelId);
    setFeedbackBanner(`Switched Roblox Studio bridge to channel "${check.channelId}".`);
  };

  const handleRandomChannel = () => {
    playClickSound();
    const next = createRandomRobloxChannelId();
    setChannelInput(next);
    setChannelError(null);
    onChangeChannelId(next);
    setFeedbackBanner(`Generated fresh Bridge Channel ID: ${next}`);
  };

  const handleDownloadPlugin = () => {
    playSuccessSound();
    const blob = new Blob([pluginLuau], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SurgeAI_RuStudio_Bridge.server.lua';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConnectSampleStudio = async () => {
    playClickSound();
    setSendingId('sample');
    try {
      const resp = await fetch('/api/roblox/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          ...DEMO_ROBLOX_HEARTBEAT,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as RobloxStudioSessionState;
        setState(data);
        playSuccessSound();
        setFeedbackBanner(
          `Connected sample place "${data.placeName}" with ${data.explorer.length} Explorer nodes.`,
        );
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleDisconnectStudio = async () => {
    playClickSound();
    setSendingId('disconnect');
    try {
      const resp = await fetch('/api/roblox/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as RobloxStudioSessionState;
        setState(data);
        setFeedbackBanner('Disconnected current Studio heartbeat on this channel.');
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleSendPresetToStudio = async (preset: RobloxHelpfulPreset) => {
    playClickSound();
    setSendingId(preset.id);
    try {
      const resp = await fetch('/api/roblox/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          action: 'create_script',
          title: `${preset.scriptType}: ${preset.scriptName}`,
          payload: {
            name: preset.scriptName,
            scriptType: preset.scriptType,
            parentPath: preset.parentPath,
            source: preset.source,
          },
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { state?: RobloxStudioSessionState };
        if (data.state) setState(data.state);
        playSuccessSound();
        setFeedbackBanner(
          `Queued "${preset.scriptName}" (${preset.scriptType}) -> ${preset.parentPath}.`,
        );
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleSendCustomCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCode.trim()) return;
    playClickSound();
    setSendingId('custom');
    try {
      const body =
        customMode === 'create_script'
          ? {
              channelId,
              action: 'create_script',
              title: `${customScriptType}: ${customName.trim() || 'SurgeScript'}`,
              payload: {
                name: customName.trim() || 'SurgeScript',
                scriptType: customScriptType,
                parentPath: customParentPath.trim() || 'ServerScriptService',
                source: customCode,
              },
            }
          : {
              channelId,
              action: 'run_luau',
              title: customName.trim() || 'Run Luau Snippet',
              payload: {
                code: customCode,
              },
            };

      const resp = await fetch('/api/roblox/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { state?: RobloxStudioSessionState };
        if (data.state) setState(data.state);
        playSuccessSound();
        setFeedbackBanner(
          customMode === 'create_script'
            ? `Queued script "${customName.trim() || 'SurgeScript'}" for Roblox Studio.`
            : 'Queued Luau snippet for Roblox Studio.',
        );
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleSimulateCommandApplied = async (commandId: string, title: string) => {
    playClickSound();
    const resp = await fetch('/api/roblox/result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channelId,
        commandId,
        status: 'applied',
        resultMessage: `Applied "${title}" cleanly.`,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as RobloxStudioSessionState;
      setState(data);
      playSuccessSound();
    }
  };

  const visiblePresets =
    category === 'All'
      ? ROBLOX_HELPFUL_PRESETS
      : ROBLOX_HELPFUL_PRESETS.filter((p) => p.category === category);

  const explorerNodes = state?.explorer ?? [];
  const commands = state?.commands ?? [];
  const outputLogs = state?.outputLogs ?? [];
  const isConnected = Boolean(state?.connected);

  return (
    <div className="space-y-5">
      {feedbackBanner && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 text-xs text-zinc-800 shadow-xs dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-200">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="truncate">{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            aria-label="Dismiss notice"
            className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1. Bridge Pairing & Studio Plugin Card */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416] space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
              <Gamepad2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Roblox Studio Live Bridge (RuStudio Compatible)
              </h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    isConnected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isConnected ? 'bg-emerald-500' : 'bg-zinc-400'
                    }`}
                  />
                  <span>
                    {isConnected
                      ? `Connected · ${state?.placeName}`
                      : 'Waiting for Roblox Studio plugin'}
                  </span>
                </span>
                <span className="text-zinc-400" aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {explorerNodes.length} Explorer nodes
                </span>
              </div>
            </div>
          </div>

          {/* Toggle Roblox MCP in Chat */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900 shrink-0">
            <div className="sm:text-right">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                AI Studio MCP Tools
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {robloxMcpActive ? 'Enabled in AI Chat' : 'Paused in AI Chat'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={robloxMcpActive}
              aria-label="Toggle Roblox Studio MCP in AI Chat"
              onClick={() => {
                playClickSound();
                onToggleRobloxMcp();
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                robloxMcpActive ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-xs transition-transform ${
                  robloxMcpActive
                    ? 'translate-x-5 bg-white dark:bg-zinc-950'
                    : 'translate-x-0 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Channel Pairing Controls */}
        <form onSubmit={handleApplyChannel} className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label
              htmlFor="roblox-channel-input"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Bridge Channel ID (non-secret pairing ID baked into your Studio plugin)
            </label>
            <div className="flex gap-2">
              <input
                id="roblox-channel-input"
                type="text"
                value={channelInput}
                onChange={(e) => setChannelInput(e.target.value)}
                placeholder="surge_rbx_studio_1"
                className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="h-9 shrink-0 rounded-xl bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={handleRandomChannel}
                className="h-9 shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                New ID
              </button>
            </div>
            {channelError && <p className="mt-1 text-xs text-red-500">{channelError}</p>}
          </div>

          <div className="lg:col-span-7 flex flex-col justify-end">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText('plugin', pluginLuau)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                {copiedId === 'plugin' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === 'plugin' ? 'Plugin Copied' : 'Copy Plugin Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPlugin}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download .lua</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setPluginPreviewOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>View Plugin</span>
              </button>

              {!isConnected ? (
                <button
                  type="button"
                  onClick={() => void handleConnectSampleStudio()}
                  disabled={sendingId === 'sample'}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-50"
                >
                  {sendingId === 'sample' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5" />
                  )}
                  <span>Connect Sample Place</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDisconnectStudio()}
                  disabled={sendingId === 'disconnect'}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Concise 3-step Studio setup guide */}
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 md:grid-cols-3">
          <div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">1. Install Plugin:</span>{' '}
            Download <code className="font-mono text-[11px]">SurgeAI_RuStudio_Bridge.server.lua</code> into your Roblox Studio Plugins folder.
          </div>
          <div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">2. Allow HTTP:</span>{' '}
            In Studio open <span className="font-medium">Game Settings &gt; Security</span> and enable <span className="font-medium">Allow HTTP Requests</span>.
          </div>
          <div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">3. Connect &amp; Build:</span>{' '}
            Click <span className="font-medium">SurgeAI Connect</span> in Plugins, then ask AI in Chat or send scripts below.
          </div>
        </div>
      </section>

      {/* 2. 1-Click Helpful Roblox Systems */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Helpful Roblox Luau Systems
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Send production Luau scripts straight to Roblox Studio or customize them with AI.
            </p>
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
            {PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playClickSound();
                  setCategory(cat);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  category === cat
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visiblePresets.map((preset) => (
            <article
              key={preset.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {preset.title}
                  </h4>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                    {preset.scriptType}
                  </span>
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {preset.parentPath}.{preset.scriptName}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {preset.description}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => void handleSendPresetToStudio(preset)}
                  disabled={sendingId === preset.id}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50"
                >
                  {sendingId === preset.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Send to Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onUsePresetInChat(preset.aiPrompt);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Ask AI to Build</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Custom Script / Luau Command Sender */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Quick Studio Script &amp; Luau Sender
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Push a Script/LocalScript into Explorer or run a Luau snippet directly inside Studio.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setCustomMode('create_script')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                customMode === 'create_script'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Insert Script
            </button>
            <button
              type="button"
              onClick={() => setCustomMode('run_luau')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                customMode === 'run_luau'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Run Luau
            </button>
          </div>
        </div>

        <form onSubmit={handleSendCustomCommand} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="rbx-custom-name"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {customMode === 'create_script' ? 'Script Name' : 'Command Title'}
              </label>
              <input
                id="rbx-custom-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-mono text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {customMode === 'create_script' && (
              <>
                <div>
                  <label
                    htmlFor="rbx-custom-type"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Script Class
                  </label>
                  <select
                    id="rbx-custom-type"
                    value={customScriptType}
                    onChange={(e) =>
                      setCustomScriptType(
                        e.target.value as 'Script' | 'LocalScript' | 'ModuleScript',
                      )
                    }
                    className="h-[34px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="Script">Script</option>
                    <option value="LocalScript">LocalScript</option>
                    <option value="ModuleScript">ModuleScript</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rbx-custom-parent"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Parent Service / Path
                  </label>
                  <input
                    id="rbx-custom-parent"
                    type="text"
                    value={customParentPath}
                    onChange={(e) => setCustomParentPath(e.target.value)}
                    placeholder="ServerScriptService"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-mono text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </>
            )}
          </div>

          <textarea
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value)}
            rows={4}
            aria-label="Luau code editor"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onUsePresetInChat(
                  `Improve and send this Roblox Luau code into ${customParentPath}:\n\`\`\`lua\n${customCode}\n\`\`\``,
                );
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Ask AI to Improve</span>
            </button>
            <button
              type="submit"
              disabled={sendingId === 'custom' || !customCode.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Queue for Studio</span>
            </button>
          </div>
        </form>
      </section>

      {/* 4. Live Explorer + Command Queue & Output */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Explorer */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#141416] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
              <FolderTree className="h-4 w-4 text-zinc-500" />
              <span>Live Studio Explorer ({explorerNodes.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => void fetchState(false)}
              disabled={loadingState}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3 w-3 ${loadingState ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {explorerNodes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-8 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              No Roblox Studio Explorer snapshot yet. Connect your Studio plugin or click{' '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                Connect Sample Place
              </span>{' '}
              above to preview Explorer indexing.
            </div>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {explorerNodes.map((node) => (
                <div
                  key={`${node.path}-${node.className}`}
                  className="flex items-start justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                        {node.path}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        {node.className}
                      </span>
                    </div>
                    {node.sourcePreview && (
                      <div className="mt-1 truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        {node.sourcePreview}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onUsePresetInChat(
                        `Inspect "${node.path}" (${node.className}) in my connected Roblox Studio place and help me enhance it.`,
                      );
                    }}
                    className="shrink-0 text-[11px] font-semibold text-zinc-800 hover:underline dark:text-zinc-200"
                  >
                    Ask AI
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Command Queue & Studio Logs */}
        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#141416] space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
            <Terminal className="h-4 w-4 text-zinc-500" />
            <span>Studio Command Queue ({commands.length})</span>
          </h3>

          {commands.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              Commands from Helpful Systems or AI Chat MCP tools appear here until Studio applies them.
            </div>
          ) : (
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {commands.map((cmd) => (
                <div
                  key={cmd.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/70"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                      {cmd.title}
                    </div>
                    <div className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      {cmd.resultMessage || `${cmd.action} · ${cmd.status}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {cmd.status === 'queued' && (
                      <button
                        type="button"
                        onClick={() => void handleSimulateCommandApplied(cmd.id, cmd.title)}
                        className="rounded-lg border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        Mark Applied
                      </button>
                    )}
                    <span
                      className={`text-[11px] font-semibold uppercase ${
                        cmd.status === 'applied'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : cmd.status === 'error'
                            ? 'text-red-500'
                            : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {cmd.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {outputLogs.length > 0 && (
            <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
              <div className="mb-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Recent Studio Output
              </div>
              <div className="max-h-24 overflow-y-auto rounded-xl bg-zinc-950 p-2.5 font-mono text-[11px] leading-relaxed text-zinc-200">
                {outputLogs.map((line, i) => (
                  <div key={`${i}-${line.slice(0, 16)}`}>{line}</div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Plugin Luau Preview Modal */}
      {pluginPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Roblox Studio Luau plugin script"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#141416]">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                SurgeAI_RuStudio_Bridge.server.lua
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText('modal-plugin', pluginLuau)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedId === 'modal-plugin' ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPluginPreviewOpen(false)}
                  aria-label="Close plugin preview"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200">
              {pluginLuau}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
