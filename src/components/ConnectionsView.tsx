import {
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  FileCode2,
  FolderOpen,
  Gamepad2,
  Link2,
  Loader2,
  MessageSquare,
  Paperclip,
  Plug,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ChatAttachment,
  CustomAiConnection,
  McpServerConfig,
  McpToolSpec,
} from '../types/surge';
import {
  CUSTOM_AI_TEMPLATES,
  MCP_STARTER_TEMPLATES,
  classifyAttachmentKind,
  validateCustomAiInput,
  validateMcpServerInput,
} from '../lib/connections';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';
import { RobloxStudioPanel } from './RobloxStudioPanel';

export type ConnectionsTab = 'mcp' | 'roblox' | 'ais' | 'files';

interface ConnectionsViewProps {
  initialTab?: ConnectionsTab;
  mcpServers: McpServerConfig[];
  activeMcpServerIds: string[];
  onToggleMcpServer: (serverId: string) => void;
  onAddMcpServer: (server: McpServerConfig) => void;
  onUpdateMcpServer: (serverId: string, patch: Partial<McpServerConfig>) => void;
  onDeleteMcpServer: (serverId: string) => void;
  onUseMcpInChat: (server: McpServerConfig, tool?: McpToolSpec) => void;
  customConnections: CustomAiConnection[];
  onAddCustomConnection: (conn: CustomAiConnection) => void;
  onUpdateCustomConnection: (connId: string, patch: Partial<CustomAiConnection>) => void;
  onDeleteCustomConnection: (connId: string) => void;
  onUseCustomAiInChat: (conn: CustomAiConnection) => void;
  onAttachWorkspaceFileToChat: (attachment: ChatAttachment) => void;
  robloxChannelId: string;
  onChangeRobloxChannelId: (nextChannelId: string) => void;
  onUseRobloxPresetInChat: (prompt: string) => void;
}

export function ConnectionsView({
  initialTab = 'mcp',
  mcpServers,
  activeMcpServerIds,
  onToggleMcpServer,
  onAddMcpServer,
  onUpdateMcpServer,
  onDeleteMcpServer,
  onUseMcpInChat,
  customConnections,
  onAddCustomConnection,
  onUpdateCustomConnection,
  onDeleteCustomConnection,
  onUseCustomAiInChat,
  onAttachWorkspaceFileToChat,
  robloxChannelId,
  onChangeRobloxChannelId,
  onUseRobloxPresetInChat,
}: ConnectionsViewProps) {
  const [tab, setTab] = useState<ConnectionsTab>(initialTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add MCP Server Modal state
  const [mcpModalOpen, setMcpModalOpen] = useState(false);
  const [mcpName, setMcpName] = useState('');
  const [mcpUrl, setMcpUrl] = useState('');
  const [mcpDesc, setMcpDesc] = useState('');
  const [mcpAuthEnv, setMcpAuthEnv] = useState('');
  const [mcpErrors, setMcpErrors] = useState<Record<string, string>>({});
  const [inspectingServerId, setInspectingServerId] = useState<string | null>(null);

  // Add Custom AI Modal state
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiName, setAiName] = useState('');
  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [aiModelId, setAiModelId] = useState('');
  const [aiProtocol, setAiProtocol] = useState<'openai-compatible' | 'anthropic-compatible'>(
    'openai-compatible',
  );
  const [aiContext, setAiContext] = useState('128K');
  const [aiAuthEnv, setAiAuthEnv] = useState('');
  const [aiDesc, setAiDesc] = useState('');
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});
  const [testingConnId, setTestingConnId] = useState<string | null>(null);

  // Workspace Files Bridge state
  const [workspaceFiles, setWorkspaceFiles] = useState<string[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [fileQuery, setFileQuery] = useState('');
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadWorkspaceFiles = async () => {
    setLoadingFiles(true);
    try {
      const resp = await fetch('/api/mcp/workspace/files');
      if (resp.ok) {
        const data = (await resp.json()) as { files?: string[] };
        if (Array.isArray(data.files)) {
          setWorkspaceFiles(data.files);
        }
      }
    } catch {
      // Ignore offline error
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (tab === 'files' && workspaceFiles.length === 0) {
      void loadWorkspaceFiles();
    }
  }, [tab, workspaceFiles.length]);

  const handleCopyText = async (text: string) => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(text);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleInspectServer = async (server: McpServerConfig) => {
    playClickSound();
    setInspectingServerId(server.id);
    try {
      const resp = await fetch('/api/mcp/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ server, robloxChannelId }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        tools?: McpToolSpec[];
        message?: string;
      };
      const ok = Boolean(resp.ok && data.ok);
      if (ok) playSuccessSound();
      onUpdateMcpServer(server.id, {
        tools: Array.isArray(data.tools) ? data.tools : server.tools,
        status: ok ? 'connected' : 'error',
        statusMessage: data.message || (ok ? 'Connected' : 'Unable to reach MCP endpoint.'),
        lastTestedAt: new Date().toISOString(),
      });
    } catch {
      onUpdateMcpServer(server.id, {
        status: 'error',
        statusMessage: 'Unable to reach MCP inspection endpoint.',
        lastTestedAt: new Date().toISOString(),
      });
    } finally {
      setInspectingServerId(null);
    }
  };

  const handleCreateMcp = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateMcpServerInput({
      name: mcpName,
      url: mcpUrl,
      authEnvVar: mcpAuthEnv,
    });
    if (!check.valid) {
      setMcpErrors(check.errors);
      return;
    }
    playSuccessSound();
    const created: McpServerConfig = {
      id: `mcp_${Date.now()}`,
      name: mcpName.trim(),
      transport: 'http',
      url: mcpUrl.trim(),
      description: mcpDesc.trim() || 'Connected Streamable HTTP / JSON-RPC MCP server.',
      authEnvVar: mcpAuthEnv.trim() || undefined,
      tools: [],
      status: 'ready',
      statusMessage: 'Saved · click Inspect Tools to discover endpoints',
      isBuiltin: false,
    };
    onAddMcpServer(created);
    setMcpName('');
    setMcpUrl('');
    setMcpDesc('');
    setMcpAuthEnv('');
    setMcpErrors({});
    setMcpModalOpen(false);
    void handleInspectServer(created);
  };

  const handleTestCustomAi = async (conn: CustomAiConnection) => {
    playClickSound();
    setTestingConnId(conn.id);
    try {
      const resp = await fetch('/api/connections/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connection: conn }),
      });
      const data = (await resp.json()) as { ok?: boolean; message?: string };
      const ok = Boolean(resp.ok && data.ok);
      if (ok) playSuccessSound();
      onUpdateCustomConnection(conn.id, {
        status: ok ? 'connected' : 'error',
        statusMessage: data.message || (ok ? 'Endpoint ready' : 'Connection check failed'),
        lastTestedAt: new Date().toISOString(),
      });
    } catch {
      onUpdateCustomConnection(conn.id, {
        status: 'error',
        statusMessage: 'Unable to reach test route.',
        lastTestedAt: new Date().toISOString(),
      });
    } finally {
      setTestingConnId(null);
    }
  };

  const handleCreateCustomAi = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomAiInput({
      name: aiName,
      baseUrl: aiBaseUrl,
      modelId: aiModelId,
      authEnvVar: aiAuthEnv,
    });
    if (!check.valid) {
      setAiErrors(check.errors);
      return;
    }
    playSuccessSound();
    const created: CustomAiConnection = {
      id: `ai_${Date.now()}`,
      name: aiName.trim(),
      baseUrl: aiBaseUrl.trim(),
      modelId: aiModelId.trim(),
      protocol: aiProtocol,
      authEnvVar: aiAuthEnv.trim() || undefined,
      contextWindow: aiContext.trim() || '128K',
      description: aiDesc.trim() || `${aiProtocol} model endpoint`,
      status: 'untested',
    };
    onAddCustomConnection(created);
    setAiName('');
    setAiBaseUrl('');
    setAiModelId('');
    setAiAuthEnv('');
    setAiDesc('');
    setAiErrors({});
    setAiModalOpen(false);
  };

  const handlePreviewFile = async (filePath: string) => {
    playClickSound();
    setPreviewPath(filePath);
    setLoadingPreview(true);
    try {
      const resp = await fetch(`/api/mcp/workspace/file?path=${encodeURIComponent(filePath)}`);
      const data = (await resp.json()) as { content?: string; error?: string };
      setPreviewContent(data.content ?? data.error ?? '');
    } catch {
      setPreviewContent('Unable to read workspace file.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleAttachFile = async (filePath: string) => {
    playSuccessSound();
    let content = previewPath === filePath ? previewContent : '';
    if (!content) {
      try {
        const resp = await fetch(`/api/mcp/workspace/file?path=${encodeURIComponent(filePath)}`);
        const data = (await resp.json()) as { content?: string };
        content = data.content ?? '';
      } catch {
        content = '';
      }
    }
    const name = filePath.split('/').pop() || filePath;
    onAttachWorkspaceFileToChat({
      id: `ws_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: filePath,
      mimeType: 'text/plain',
      sizeBytes: new Blob([content]).size,
      kind: classifyAttachmentKind(name, 'text/plain') === 'image' ? 'text' : classifyAttachmentKind(name, 'text/plain'),
      textContent: content,
    });
  };

  const filteredFiles = workspaceFiles.filter((f) =>
    fileQuery.trim() ? f.toLowerCase().includes(fileQuery.trim().toLowerCase()) : true,
  );

  return (
    <div className="h-full overflow-y-auto bg-[#FAFAFA] px-4 py-6 dark:bg-[#09090B] lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Connect, MCP Servers, Roblox Studio &amp; Any AI
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Connect Model Context Protocol (MCP) servers like plugins, pair live Roblox Studio / RuStudio places for AI scripting, link any OpenAI/Anthropic-compatible AI endpoint, and attach project files to chat.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tab === 'mcp' && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setMcpErrors({});
                  setMcpModalOpen(true);
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Add MCP Server</span>
              </button>
            )}
            {tab === 'ais' && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setAiErrors({});
                  setAiModalOpen(true);
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Connect Any AI</span>
              </button>
            )}
            {tab === 'files' && (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  void loadWorkspaceFiles();
                }}
                disabled={loadingFiles}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                <span>Refresh Files</span>
              </button>
            )}
          </div>
        </div>

        {/* Segmented Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Connection categories"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900 sm:inline-flex sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mcp'}
            onClick={() => {
              playClickSound();
              setTab('mcp');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'mcp'
                ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <Server className="h-3.5 w-3.5 shrink-0" />
            <span>MCP Servers ({mcpServers.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'roblox'}
            onClick={() => {
              playClickSound();
              setTab('roblox');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'roblox'
                ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span>Roblox Studio</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ais'}
            onClick={() => {
              playClickSound();
              setTab('ais');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'ais'
                ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" />
            <span>Connect Any AI ({customConnections.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'files'}
            onClick={() => {
              playClickSound();
              setTab('files');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'files'
                ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Workspace Files</span>
          </button>
        </div>

        {/* TAB: ROBLOX STUDIO BRIDGE */}
        {tab === 'roblox' && (
          <RobloxStudioPanel
            channelId={robloxChannelId}
            onChangeChannelId={onChangeRobloxChannelId}
            onUsePresetInChat={onUseRobloxPresetInChat}
            robloxMcpActive={activeMcpServerIds.includes('mcp_roblox_studio')}
            onToggleRobloxMcp={() => onToggleMcpServer('mcp_roblox_studio')}
          />
        )}

        {/* TAB 1: MCP SERVERS */}
        {tab === 'mcp' && (
          <div className="space-y-5">
            {/* Quick MCP Templates */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141416]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Quick MCP Server Starters
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Click to prefill endpoint
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {MCP_STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setMcpName(tpl.name);
                      setMcpUrl(tpl.url);
                      setMcpDesc(tpl.description);
                      setMcpAuthEnv(tpl.authEnvVar ?? '');
                      setMcpErrors({});
                      setMcpModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-3 w-3 text-zinc-500" />
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* MCP Server Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {mcpServers.map((server) => {
                const isActive = activeMcpServerIds.includes(server.id);
                const isInspecting = inspectingServerId === server.id;
                return (
                  <article
                    key={server.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors dark:bg-[#141416] ${
                      isActive
                        ? 'border-zinc-900 dark:border-zinc-200'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {server.name}
                          </h3>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            {server.url}
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          aria-label={`Toggle MCP server ${server.name}`}
                          onClick={() => {
                            playClickSound();
                            onToggleMcpServer(server.id);
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            isActive
                              ? 'bg-zinc-900 dark:bg-zinc-100'
                              : 'bg-zinc-300 dark:bg-zinc-700'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-xs transition-transform ${
                              isActive
                                ? 'translate-x-5 bg-white dark:bg-zinc-950'
                                : 'translate-x-0 bg-white'
                            }`}
                          />
                        </button>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {server.description}
                      </p>

                      {server.authEnvVar && (
                        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span>Auth secret:</span>
                          <code className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                            {server.authEnvVar}
                          </code>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(server.authEnvVar!)}
                            aria-label={`Copy ${server.authEnvVar}`}
                            className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            {copiedKey === server.authEnvVar ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}

                      {server.statusMessage && (
                        <div
                          className={`mt-3 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs ${
                            server.status === 'connected'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : server.status === 'error'
                                ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {server.status === 'connected' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <CircleDashed className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{server.statusMessage}</span>
                        </div>
                      )}

                      {server.tools.length > 0 && (
                        <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                          <div className="mb-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                            Discovered Tools ({server.tools.length})
                          </div>
                          <div className="space-y-1 max-h-56 overflow-y-auto">
                            {server.tools.map((tool) => (
                              <div
                                key={tool.name}
                                className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs dark:bg-zinc-900/70"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                                    {tool.name}
                                  </div>
                                  {tool.description && (
                                    <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                      {tool.description}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playClickSound();
                                    onUseMcpInChat(server, tool);
                                  }}
                                  className="shrink-0 text-[11px] font-semibold text-zinc-800 hover:underline dark:text-zinc-200"
                                >
                                  Use
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleInspectServer(server)}
                          disabled={isInspecting}
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-50"
                        >
                          {isInspecting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Wrench className="h-3.5 w-3.5" />
                          )}
                          <span>Inspect Tools</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onUseMcpInChat(server);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                        >
                          <Plug className="h-3.5 w-3.5" />
                          <span>Use in Chat</span>
                        </button>
                      </div>

                      {!server.isBuiltin && (
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onDeleteMcpServer(server.id);
                          }}
                          aria-label={`Delete MCP server ${server.name}`}
                          className="rounded p-1.5 text-zinc-400 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CONNECT ANY AI */}
        {tab === 'ais' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141416]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Connect Local or Custom AI Gateways
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Works in Chat &amp; App Studio
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {CUSTOM_AI_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setAiName(tpl.name);
                      setAiBaseUrl(tpl.baseUrl);
                      setAiModelId(tpl.modelId);
                      setAiProtocol(tpl.protocol);
                      setAiContext(tpl.contextWindow);
                      setAiAuthEnv(tpl.authEnvVar ?? '');
                      setAiDesc(tpl.description);
                      setAiErrors({});
                      setAiModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-3 w-3 text-zinc-500" />
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {customConnections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center dark:border-zinc-700 dark:bg-[#141416]">
                <Link2 className="mx-auto mb-3 h-7 w-7 text-zinc-400" />
                <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  No custom AI endpoints connected yet
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                  Add Ollama, LM Studio, Together AI, Hugging Face, vLLM, or any OpenAI/Anthropic-compatible endpoint to use it directly from the Chat model picker.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setAiModalOpen(true);
                  }}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  <Plus className="h-4 w-4" />
                  <span>Connect Custom AI</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {customConnections.map((conn) => {
                  const isTesting = testingConnId === conn.id;
                  return (
                    <article
                      key={conn.id}
                      className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {conn.name}
                            </h3>
                            <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                              <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                                {conn.modelId}
                              </span>{' '}
                              · {conn.contextWindow} · {conn.protocol}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-medium shrink-0 ${
                              conn.status === 'connected'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : conn.status === 'error'
                                  ? 'text-red-500'
                                  : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            {conn.status === 'connected'
                              ? 'Connected'
                              : conn.status === 'error'
                                ? 'Check Failed'
                                : 'Ready'}
                          </span>
                        </div>

                        <div className="mt-2 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                          {conn.baseUrl}
                        </div>

                        {conn.description && (
                          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">
                            {conn.description}
                          </p>
                        )}

                        {conn.authEnvVar && (
                          <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span>Secret variable:</span>
                            <code className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                              {conn.authEnvVar}
                            </code>
                            <button
                              type="button"
                              onClick={() => void handleCopyText(conn.authEnvVar!)}
                              className="inline-flex items-center gap-1 rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              {copiedKey === conn.authEnvVar ? (
                                <>
                                  <Check className="h-2.5 w-2.5 text-emerald-500" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-2.5 w-2.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {conn.statusMessage && (
                          <div
                            className={`mt-3 rounded-xl px-3 py-1.5 text-xs ${
                              conn.status === 'connected'
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {conn.statusMessage}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleTestCustomAi(conn)}
                            disabled={isTesting}
                            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-50"
                          >
                            {isTesting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            <span>Test Endpoint</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              onUseCustomAiInChat(conn);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>Use in Chat</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onDeleteCustomConnection(conn.id);
                          }}
                          aria-label={`Delete custom AI ${conn.name}`}
                          className="rounded p-1.5 text-zinc-400 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: WORKSPACE FILES BRIDGE */}
        {tab === 'files' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141416] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Project Files ({filteredFiles.length})
                </h3>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Via Workspace MCP
                </span>
              </div>

              <input
                type="search"
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
                placeholder="Filter project files..."
                aria-label="Filter workspace project files"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />

              <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
                {loadingFiles ? (
                  <div className="flex items-center gap-2 py-6 justify-center text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Indexing workspace files...</span>
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No matching files found.
                  </p>
                ) : (
                  filteredFiles.map((filePath) => {
                    const selected = previewPath === filePath;
                    return (
                      <div
                        key={filePath}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                          selected
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'hover:bg-zinc-100 text-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handlePreviewFile(filePath)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <span className="truncate font-mono text-[11px]">{filePath}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAttachFile(filePath)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            selected
                              ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-950'
                              : 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                          }`}
                        >
                          <Paperclip className="h-3 w-3" />
                          <span>Attach</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#141416]">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <span className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {previewPath || 'Select a file to inspect'}
                </span>
                {previewPath && (
                  <button
                    type="button"
                    onClick={() => void handleAttachFile(previewPath)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white shrink-0"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    <span>Attach to Chat</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-auto p-4 min-h-[320px] max-h-[480px]">
                {loadingPreview ? (
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading file contents...</span>
                  </div>
                ) : previewPath ? (
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {previewContent}
                  </pre>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    <FolderOpen className="mb-2 h-6 w-6 opacity-60" />
                    <p>Click any file on the left to inspect its contents or attach it to AI Chat.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add MCP Server Modal */}
      {mcpModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add MCP server"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#141416]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Connect MCP Server
              </h3>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setMcpModalOpen(false);
                }}
                aria-label="Close MCP modal"
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMcp} className="space-y-4">
              <div>
                <label htmlFor="mcp-name-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Server Name
                </label>
                <input
                  id="mcp-name-input"
                  type="text"
                  value={mcpName}
                  onChange={(e) => setMcpName(e.target.value)}
                  placeholder="e.g. GitHub MCP or Context7 Docs"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {mcpErrors.name && <p className="mt-1 text-xs text-red-500">{mcpErrors.name}</p>}
              </div>

              <div>
                <label htmlFor="mcp-url-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  MCP Endpoint URL (Streamable HTTP / JSON-RPC)
                </label>
                <input
                  id="mcp-url-input"
                  type="url"
                  value={mcpUrl}
                  onChange={(e) => setMcpUrl(e.target.value)}
                  placeholder="https://mcp.example.com/mcp or http://localhost:3100/mcp"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {mcpErrors.url && <p className="mt-1 text-xs text-red-500">{mcpErrors.url}</p>}
              </div>

              <div>
                <label htmlFor="mcp-env-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Auth Secret Variable Name (Optional, set in Settings &gt; Secrets)
                </label>
                <input
                  id="mcp-env-input"
                  type="text"
                  value={mcpAuthEnv}
                  onChange={(e) => setMcpAuthEnv(e.target.value)}
                  placeholder="e.g. GITHUB_MCP_TOKEN (leave blank if public/local)"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-mono text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {mcpErrors.authEnvVar && <p className="mt-1 text-xs text-red-500">{mcpErrors.authEnvVar}</p>}
              </div>

              <div>
                <label htmlFor="mcp-desc-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Description (Optional)
                </label>
                <input
                  id="mcp-desc-input"
                  type="text"
                  value={mcpDesc}
                  onChange={(e) => setMcpDesc(e.target.value)}
                  placeholder="Tools and resources exposed by this MCP server"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setMcpModalOpen(false);
                  }}
                  className="h-9 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Save &amp; Inspect
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Connect Any AI Modal */}
      {aiModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Connect custom AI endpoint"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#141416]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Connect Any AI Endpoint
              </h3>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setAiModalOpen(false);
                }}
                aria-label="Close AI connection modal"
                className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomAi} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ai-name-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    Display Name
                  </label>
                  <input
                    id="ai-name-input"
                    type="text"
                    value={aiName}
                    onChange={(e) => setAiName(e.target.value)}
                    placeholder="e.g. Local Ollama"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  {aiErrors.name && <p className="mt-1 text-xs text-red-500">{aiErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="ai-protocol-select" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    API Protocol
                  </label>
                  <select
                    id="ai-protocol-select"
                    value={aiProtocol}
                    onChange={(e) =>
                      setAiProtocol(e.target.value as 'openai-compatible' | 'anthropic-compatible')
                    }
                    className="h-[38px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="openai-compatible">OpenAI-Compatible (/chat/completions)</option>
                    <option value="anthropic-compatible">Anthropic-Compatible (/v1/messages)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ai-baseurl-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Endpoint Base URL
                </label>
                <input
                  id="ai-baseurl-input"
                  type="url"
                  value={aiBaseUrl}
                  onChange={(e) => setAiBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1 or https://api.together.xyz/v1"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {aiErrors.baseUrl && <p className="mt-1 text-xs text-red-500">{aiErrors.baseUrl}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="ai-modelid-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    Target Model ID
                  </label>
                  <input
                    id="ai-modelid-input"
                    type="text"
                    value={aiModelId}
                    onChange={(e) => setAiModelId(e.target.value)}
                    placeholder="e.g. llama3.2 or Qwen/Qwen2.5-72B-Instruct"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-mono text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  {aiErrors.modelId && <p className="mt-1 text-xs text-red-500">{aiErrors.modelId}</p>}
                </div>

                <div>
                  <label htmlFor="ai-ctx-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    Context Window
                  </label>
                  <input
                    id="ai-ctx-input"
                    type="text"
                    value={aiContext}
                    onChange={(e) => setAiContext(e.target.value)}
                    placeholder="128K"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ai-env-input" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Secret Variable Name (Optional, set in Settings &gt; Secrets)
                </label>
                <input
                  id="ai-env-input"
                  type="text"
                  value={aiAuthEnv}
                  onChange={(e) => setAiAuthEnv(e.target.value)}
                  placeholder="e.g. TOGETHER_API_KEY (leave blank for local Ollama/LM Studio)"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-mono text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {aiErrors.authEnvVar && <p className="mt-1 text-xs text-red-500">{aiErrors.authEnvVar}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setAiModalOpen(false);
                  }}
                  className="h-9 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Connect AI
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
