import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ChatView } from './components/ChatView';
import { AppStudioView } from './components/AppStudioView';
import { ImageStudioView } from './components/ImageStudioView';
import { VideoStudioView } from './components/VideoStudioView';
import { PluginsView } from './components/PluginsView';
import { ProvidersView } from './components/ProvidersView';
import { ConnectionsView, type ConnectionsTab } from './components/ConnectionsView';
import { StyleModal } from './components/StyleModal';
import { MemoryModal } from './components/MemoryModal';
import { SettingsModal } from './components/SettingsModal';
import { ThreadActionModal } from './components/ThreadActionModal';
import { usePersistentState } from './hooks/usePersistentState';
import {
  SEED_APPS,
  SEED_IMAGES,
  SEED_THREADS,
  SEED_VIDEOS,
} from './data/seedWorkspace';
import { BUILTIN_PLUGINS } from './lib/plugins';
import { BUILTIN_STYLES } from './lib/modesAndStyles';
import {
  BUILTIN_MCP_SERVERS,
  customConnectionsToModels,
  stripHeavyAttachmentPayloads,
} from './lib/connections';
import { DEFAULT_ROBLOX_CHANNEL_ID } from './lib/robloxBridge';
import { AI_MODELS, PROVIDERS, getModelById } from './lib/models';
import { createThreadTitle, extractHtmlDocument } from './lib/appExtractor';
import {
  duplicateThreadInList,
  ensureActiveThreadId,
  renameThreadInList,
  setThreadArchivedInList,
  togglePinThreadInList,
} from './lib/threadActions';
import {
  playClickSound,
  playSuccessSound,
  setSoundEffectsEnabled,
} from './lib/soundEffects';
import type {
  ChatAttachment,
  ChatMessage,
  ChatThread,
  CustomAiConnection,
  GeneratedApp,
  GeneratedImageItem,
  GeneratedVideoItem,
  IntelligenceMode,
  McpServerConfig,
  McpToolSpec,
  MemoryCategory,
  PluginDefinition,
  ProviderStatus,
  StylePreset,
  UserMemory,
  WorkspaceView,
} from './types/surge';

const INITIAL_PROVIDER_STATUS: ProviderStatus[] = PROVIDERS.map((p) => ({
  ...p,
  configured: p.id === 'gemini',
  models: AI_MODELS.filter((m) => m.provider === p.id),
}));

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('chat');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isDark, setIsDark] = usePersistentState<boolean>('surgeai_theme_dark', true);
  const [soundEnabled, setSoundEnabled] = usePersistentState<boolean>('surgeai_sound_v1', true);

  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [styleModalOpen, setStyleModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [actionMenuThreadId, setActionMenuThreadId] = useState<string | null>(null);
  const [defaultChatMode, setDefaultChatMode] = usePersistentState<IntelligenceMode>(
    'surgeai_default_mode_v1',
    'smart',
  );

  const [threads, setThreads] = usePersistentState<ChatThread[]>(
    'surgeai_threads_v1',
    SEED_THREADS,
  );
  const [activeThreadId, setActiveThreadId] = usePersistentState<string>(
    'surgeai_active_thread_v1',
    SEED_THREADS[0].id,
  );

  const [apps, setApps] = usePersistentState<GeneratedApp[]>(
    'surgeai_apps_v1',
    SEED_APPS,
  );
  const [activeAppId, setActiveAppId] = usePersistentState<string>(
    'surgeai_active_app_v1',
    SEED_APPS[0].id,
  );
  const [appModelId, setAppModelId] = usePersistentState<string>(
    'surgeai_app_model_v1',
    'gemini-4-hydrogen',
  );
  const [appMode, setAppMode] = usePersistentState<IntelligenceMode>(
    'surgeai_app_mode_v1',
    'build',
  );
  const [appStyleId, setAppStyleId] = usePersistentState<string>(
    'surgeai_app_style_v1',
    'style_clean_ui',
  );

  const [images, setImages] = usePersistentState<GeneratedImageItem[]>(
    'surgeai_images_v1',
    SEED_IMAGES,
  );
  const [videos, setVideos] = usePersistentState<GeneratedVideoItem[]>(
    'surgeai_videos_v1',
    SEED_VIDEOS,
  );
  const [customPlugins, setCustomPlugins] = usePersistentState<PluginDefinition[]>(
    'surgeai_custom_plugins_v1',
    [],
  );
  const [customStyles, setCustomStyles] = usePersistentState<StylePreset[]>(
    'surgeai_custom_styles_v1',
    [],
  );
  const [memories, setMemories] = usePersistentState<UserMemory[]>(
    'surgeai_memories_v1',
    [],
  );
  const [mcpServers, setMcpServers] = usePersistentState<McpServerConfig[]>(
    'surgeai_mcp_servers_v1',
    BUILTIN_MCP_SERVERS,
  );
  const [customConnections, setCustomConnections] = usePersistentState<CustomAiConnection[]>(
    'surgeai_custom_ais_v1',
    [],
  );
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [connectionsTab, setConnectionsTab] = useState<ConnectionsTab>('mcp');
  const [robloxChannelId, setRobloxChannelId] = usePersistentState<string>(
    'surgeai_roblox_channel_v1',
    DEFAULT_ROBLOX_CHANNEL_ID,
  );
  const [chatPrefillPrompt, setChatPrefillPrompt] = useState<string | null>(null);

  const [favoriteModelIds, setFavoriteModelIds] = usePersistentState<string[]>(
    'surgeai_favorite_models_v1',
    ['gemini-4-hydrogen', 'gpt-4.1', 'claude-sonnet-4-20250514'],
  );

  const [providers, setProviders] = useState<ProviderStatus[]>(INITIAL_PROVIDER_STATUS);
  const [isRefreshingProviders, setIsRefreshingProviders] = useState(false);

  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [isAppGenerating, setIsAppGenerating] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);

  const [isImageGenerating, setIsImageGenerating] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [isVideoGenerating, setIsVideoGenerating] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const allPlugins = [...BUILTIN_PLUGINS, ...customPlugins];
  const allStyles = [...BUILTIN_STYLES, ...customStyles];
  const allMcpServers: McpServerConfig[] = [
    ...BUILTIN_MCP_SERVERS.map((b) => mcpServers.find((m) => m.id === b.id) ?? b),
    ...mcpServers.filter((m) => !BUILTIN_MCP_SERVERS.some((b) => b.id === m.id)),
  ];
  const customModels = customConnectionsToModels(customConnections);

  const rawActiveThread =
    threads.find((t) => !t.archived && t.id === activeThreadId) ??
    threads.find((t) => !t.archived) ??
    threads[0];
  const activeThread: ChatThread | undefined = rawActiveThread
    ? {
        ...rawActiveThread,
        mode: rawActiveThread.mode ?? defaultChatMode,
        styleId: rawActiveThread.styleId ?? 'style_default',
        activeMcpServerIds: rawActiveThread.activeMcpServerIds ?? [
          'mcp_surge_workspace',
          'mcp_roblox_studio',
        ],
      }
    : undefined;
  const activeMcpServerIds = activeThread?.activeMcpServerIds ?? [
    'mcp_surge_workspace',
    'mcp_roblox_studio',
  ];
  const actionMenuThread = actionMenuThreadId
    ? threads.find((t) => t.id === actionMenuThreadId) ?? null
    : null;
  const archivedThreads = threads.filter((t) => Boolean(t.archived));

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    setSoundEffectsEnabled(soundEnabled);
  }, [soundEnabled]);

  const fetchProviders = useCallback(async () => {
    setIsRefreshingProviders(true);
    try {
      const resp = await fetch('/api/providers');
      if (resp.ok) {
        const data = (await resp.json()) as { providers?: ProviderStatus[] };
        if (Array.isArray(data.providers)) {
          setProviders(data.providers);
        }
      }
    } catch {
      // Retain default status if offline
    } finally {
      setIsRefreshingProviders(false);
    }
  }, []);

  useEffect(() => {
    void fetchProviders();
  }, [fetchProviders]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setSoundEffectsEnabled(next);
    if (next) {
      playClickSound();
    }
  };

  const handleAddMemory = (input: {
    title: string;
    content: string;
    category: MemoryCategory;
  }) => {
    const created: UserMemory = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    setMemories((prev) => [created, ...prev]);
  };

  const handleToggleMemory = (memoryId: string, enabled: boolean) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === memoryId ? { ...m, enabled } : m)),
    );
  };

  const handleDeleteMemory = (memoryId: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== memoryId));
  };

  const handleCreateThread = () => {
    const newThread: ChatThread = {
      id: `thread-${Date.now()}`,
      title: 'New Conversation',
      modelId: activeThread?.modelId ?? 'gemini-4-hydrogen',
      mode: defaultChatMode,
      styleId: activeThread?.styleId ?? 'style_default',
      activePluginIds: ['precision_math'],
      activeMcpServerIds: ['mcp_surge_workspace', 'mcp_roblox_studio'],
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setChatError(null);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.filter((t) => !t.archived).length === 0) {
        const fresh: ChatThread = {
          id: `thread-${Date.now()}`,
          title: 'New Conversation',
          modelId: 'gemini-4-hydrogen',
          mode: defaultChatMode,
          styleId: 'style_default',
          activePluginIds: ['precision_math'],
          activeMcpServerIds: ['mcp_surge_workspace', 'mcp_roblox_studio'],
          messages: [],
          updatedAt: new Date().toISOString(),
        };
        const nextList = [fresh, ...remaining];
        setActiveThreadId(fresh.id);
        return nextList;
      }
      if (id === activeThreadId) {
        setActiveThreadId(ensureActiveThreadId(remaining, activeThreadId));
      }
      return remaining;
    });
  };

  const handleRenameThread = (threadId: string, newTitle: string) => {
    setThreads((prev) => renameThreadInList(prev, threadId, newTitle).threads);
  };

  const handleTogglePinThread = (threadId: string) => {
    setThreads((prev) => togglePinThreadInList(prev, threadId));
  };

  const handleDuplicateThread = (threadId: string) => {
    setThreads((prev) => {
      const result = duplicateThreadInList(prev, threadId);
      if (result.createdId) {
        setActiveThreadId(result.createdId);
      }
      return result.threads;
    });
  };

  const handleToggleArchiveThread = (threadId: string, archived: boolean) => {
    setThreads((prev) => {
      let next = setThreadArchivedInList(prev, threadId, archived);
      if (next.filter((t) => !t.archived).length === 0) {
        const fresh: ChatThread = {
          id: `thread-${Date.now()}`,
          title: 'New Conversation',
          modelId: 'gemini-4-hydrogen',
          mode: defaultChatMode,
          styleId: 'style_default',
          activePluginIds: ['precision_math'],
          activeMcpServerIds: ['mcp_surge_workspace', 'mcp_roblox_studio'],
          messages: [],
          updatedAt: new Date().toISOString(),
        };
        next = [fresh, ...next];
        setActiveThreadId(fresh.id);
      } else if (!archived) {
        setActiveThreadId(threadId);
      } else if (threadId === activeThreadId) {
        setActiveThreadId(ensureActiveThreadId(next, activeThreadId));
      }
      return next;
    });
  };

  const handleExportAllChats = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        threads,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `surgeai-chats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetWorkspace = () => {
    setThreads(SEED_THREADS);
    setActiveThreadId(SEED_THREADS[0].id);
    setApps(SEED_APPS);
    setActiveAppId(SEED_APPS[0].id);
    setImages(SEED_IMAGES);
    setVideos(SEED_VIDEOS);
    setCustomPlugins([]);
    setCustomStyles([]);
    setMemories([]);
    setMcpServers(BUILTIN_MCP_SERVERS);
    setCustomConnections([]);
    setPendingAttachments([]);
    setDefaultChatMode('smart');
  };

  const handleToggleFavoriteModel = (modelId: string) => {
    setFavoriteModelIds((prev) =>
      prev.includes(modelId)
        ? prev.filter((id) => id !== modelId)
        : [modelId, ...prev],
    );
  };

  const handleChangeModel = (modelId: string) => {
    if (activeView === 'apps') {
      setAppModelId(modelId);
      return;
    }
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, modelId } : t)),
    );
  };

  const handleChangeThreadMode = (mode: IntelligenceMode) => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, mode } : t)),
    );
  };

  const handleSelectStyle = (styleId: string) => {
    if (activeView === 'apps') {
      setAppStyleId(styleId);
      return;
    }
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === activeThread.id ? { ...t, styleId } : t)),
    );
  };

  const handleCreateStyle = (input: Omit<StylePreset, 'id' | 'isBuiltin'>) => {
    const created: StylePreset = {
      ...input,
      id: `custom_style_${Date.now()}`,
      isBuiltin: false,
    };
    setCustomStyles((prev) => [created, ...prev]);
    handleSelectStyle(created.id);
    setStyleModalOpen(false);
  };

  const handleDeleteStyle = (styleId: string) => {
    setCustomStyles((prev) => prev.filter((s) => s.id !== styleId));
    if (appStyleId === styleId) setAppStyleId('style_clean_ui');
    setThreads((prev) =>
      prev.map((t) => (t.styleId === styleId ? { ...t, styleId: 'style_default' } : t)),
    );
  };

  const handleToggleThreadPlugin = (pluginId: string) => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== activeThread.id) return t;
        const exists = t.activePluginIds.includes(pluginId);
        return {
          ...t,
          activePluginIds: exists
            ? t.activePluginIds.filter((id) => id !== pluginId)
            : [...t.activePluginIds, pluginId],
        };
      }),
    );
  };

  const handleToggleThreadMcpServer = (serverId: string) => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== activeThread.id) return t;
        const current = t.activeMcpServerIds ?? ['mcp_surge_workspace', 'mcp_roblox_studio'];
        const exists = current.includes(serverId);
        return {
          ...t,
          activeMcpServerIds: exists
            ? current.filter((id) => id !== serverId)
            : [...current, serverId],
        };
      }),
    );
  };

  const handleAddMcpServer = (server: McpServerConfig) => {
    setMcpServers((prev) => [server, ...prev]);
    if (activeThread) {
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== activeThread.id) return t;
          const current = t.activeMcpServerIds ?? ['mcp_surge_workspace', 'mcp_roblox_studio'];
          return current.includes(server.id)
            ? t
            : { ...t, activeMcpServerIds: [...current, server.id] };
        }),
      );
    }
  };

  const handleUpdateMcpServer = (serverId: string, patch: Partial<McpServerConfig>) => {
    setMcpServers((prev) => {
      const exists = prev.some((s) => s.id === serverId);
      if (exists) {
        return prev.map((s) => (s.id === serverId ? { ...s, ...patch } : s));
      }
      const builtin = BUILTIN_MCP_SERVERS.find((b) => b.id === serverId);
      if (!builtin) return prev;
      return [{ ...builtin, ...patch }, ...prev];
    });
  };

  const handleDeleteMcpServer = (serverId: string) => {
    setMcpServers((prev) => prev.filter((s) => s.id !== serverId));
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        activeMcpServerIds: (t.activeMcpServerIds ?? []).filter((id) => id !== serverId),
      })),
    );
  };

  const handleUseMcpInChat = (server: McpServerConfig, _tool?: McpToolSpec) => {
    if (activeThread && !activeMcpServerIds.includes(server.id)) {
      handleToggleThreadMcpServer(server.id);
    }
    setActiveView('chat');
  };

  const handleAddCustomConnection = (conn: CustomAiConnection) => {
    setCustomConnections((prev) => [conn, ...prev]);
  };

  const handleUpdateCustomConnection = (
    connId: string,
    patch: Partial<CustomAiConnection>,
  ) => {
    setCustomConnections((prev) =>
      prev.map((c) => (c.id === connId ? { ...c, ...patch } : c)),
    );
  };

  const handleDeleteCustomConnection = (connId: string) => {
    const customModelId = `custom:${connId}`;
    setCustomConnections((prev) => prev.filter((c) => c.id !== connId));
    if (appModelId === customModelId) {
      setAppModelId('gemini-4-hydrogen');
    }
    setThreads((prev) =>
      prev.map((t) =>
        t.modelId === customModelId ? { ...t, modelId: 'gemini-4-hydrogen' } : t,
      ),
    );
  };

  const handleUseCustomAiInChat = (conn: CustomAiConnection) => {
    const modelId = `custom:${conn.id}`;
    if (activeThread) {
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThread.id ? { ...t, modelId } : t)),
      );
    }
    setActiveView('chat');
  };

  const handleAddAttachments = (files: ChatAttachment[]) => {
    if (files.length === 0) return;
    setPendingAttachments((prev) => [...prev, ...files].slice(0, 12));
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    setPendingAttachments((prev) => prev.filter((f) => f.id !== attachmentId));
  };

  const handleAttachWorkspaceFileToChat = (attachment: ChatAttachment) => {
    handleAddAttachments([attachment]);
    setActiveView('chat');
  };

  const handleOpenConnections = (tab: ConnectionsTab = 'mcp') => {
    setConnectionsTab(tab);
    setActiveView('connections');
  };

  const handleUseRobloxPresetInChat = (prompt: string) => {
    if (activeThread && !activeMcpServerIds.includes('mcp_roblox_studio')) {
      handleToggleThreadMcpServer('mcp_roblox_studio');
    }
    setChatPrefillPrompt(prompt);
    setActiveView('chat');
  };

  const handleSendChatMessage = async (text: string) => {
    if (!activeThread) return;
    setChatError(null);

    const attachmentsForRequest = [...pendingAttachments];
    setPendingAttachments([]);

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: text,
      attachments: stripHeavyAttachmentPayloads(attachmentsForRequest),
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...activeThread.messages, userMsg];
    const nextTitle =
      activeThread.messages.length === 0
        ? createThreadTitle(
            text ||
              (attachmentsForRequest.length > 0
                ? `Files: ${attachmentsForRequest.map((a) => a.name).join(', ')}`
                : 'New Conversation'),
          )
        : activeThread.title;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: nextTitle,
              messages: nextMessages,
              updatedAt: new Date().toISOString(),
            }
          : t,
      ),
    );

    setIsChatLoading(true);
    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId: activeThread.modelId,
          messages: nextMessages.map((m, idx) =>
            idx === nextMessages.length - 1
              ? {
                  role: m.role,
                  content: m.content,
                  attachments: attachmentsForRequest,
                }
              : { role: m.role, content: m.content },
          ),
          activePluginIds: activeThread.activePluginIds,
          customPlugins,
          mcpServers: allMcpServers,
          activeMcpServerIds,
          robloxChannelId,
          customConnections,
          mode: activeThread.mode,
          styleId: activeThread.styleId,
          customStyles,
          memories,
        }),
      });

      const data = (await resp.json()) as {
        content?: string;
        modelId?: string;
        provider?: ChatMessage['provider'];
        mode?: IntelligenceMode;
        styleName?: string;
        pluginCalls?: ChatMessage['pluginCalls'];
        sources?: ChatMessage['sources'];
        error?: string;
      };

      if (!resp.ok) {
        throw new Error(data.error || `Request failed with status ${resp.status}`);
      }

      playSuccessSound();
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: data.content || '(Empty response)',
        modelId: data.modelId ?? activeThread.modelId,
        provider:
          data.provider ??
          getModelById(activeThread.modelId)?.provider ??
          (activeThread.modelId.startsWith('custom:') ? 'custom' : undefined),
        mode: data.mode ?? activeThread.mode,
        styleName: data.styleName,
        pluginCalls: data.pluginCalls,
        sources: data.sources,
        createdAt: new Date().toISOString(),
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                messages: [...nextMessages, assistantMsg],
                updatedAt: new Date().toISOString(),
              }
            : t,
        ),
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to complete chat request.');
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleOpenCodeInAppStudio = (htmlCode: string) => {
    const extracted = extractHtmlDocument(htmlCode);
    const newApp: GeneratedApp = {
      id: `app-${Date.now()}`,
      title: extracted.title,
      prompt: 'Imported from Chat code block',
      summary: extracted.summary,
      html: extracted.html,
      modelId: activeThread?.modelId ?? 'gemini-4-hydrogen',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setApps((prev) => [newApp, ...prev]);
    setActiveAppId(newApp.id);
    setActiveView('apps');
  };

  const handleCreateOrUpdateApp = async (prompt: string, buildType: 'new' | 'refine') => {
    setAppError(null);
    setIsAppGenerating(true);
    const currentApp = apps.find((a) => a.id === activeAppId);

    try {
      const resp = await fetch('/api/apps/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          modelId: appModelId,
          existingHtml: buildType === 'refine' ? currentApp?.html : undefined,
          mode: appMode,
          styleId: appStyleId,
          customStyles,
          memories,
          customConnections,
        }),
      });
      const data = (await resp.json()) as {
        title?: string;
        summary?: string;
        html?: string;
        modelId?: string;
        error?: string;
      };
      if (!resp.ok || !data.html) {
        throw new Error(data.error || 'App generation failed.');
      }

      playSuccessSound();
      if (buildType === 'refine' && currentApp) {
        setApps((prev) =>
          prev.map((a) =>
            a.id === currentApp.id
              ? {
                  ...a,
                  title: data.title || a.title,
                  summary: data.summary || a.summary,
                  html: data.html!,
                  modelId: data.modelId || appModelId,
                  updatedAt: new Date().toISOString(),
                }
              : a,
          ),
        );
      } else {
        const created: GeneratedApp = {
          id: `app-${Date.now()}`,
          title: data.title || 'Generated App',
          prompt,
          summary: data.summary || 'Interactive web application.',
          html: data.html,
          modelId: data.modelId || appModelId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setApps((prev) => [created, ...prev]);
        setActiveAppId(created.id);
      }
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Unable to generate application.');
    } finally {
      setIsAppGenerating(false);
    }
  };

  const handleGenerateImage = async (opts: {
    prompt: string;
    modelId: string;
    aspectRatio: '1:1' | '16:9' | '4:3' | '9:16';
    resolution: '1K' | '2K';
  }) => {
    setImageError(null);
    setIsImageGenerating(true);
    try {
      const resp = await fetch('/api/media/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      });
      const data = (await resp.json()) as {
        imageUrl?: string;
        modelId?: string;
        error?: string;
      };
      if (!resp.ok || !data.imageUrl) {
        throw new Error(data.error || 'Image generation failed.');
      }

      playSuccessSound();
      const item: GeneratedImageItem = {
        id: `img-${Date.now()}`,
        prompt: opts.prompt,
        imageUrl: data.imageUrl,
        aspectRatio: opts.aspectRatio,
        resolution: opts.resolution,
        modelId: data.modelId || opts.modelId,
        createdAt: new Date().toISOString(),
      };
      setImages((prev) => [item, ...prev]);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setIsImageGenerating(false);
    }
  };

  const handleGenerateVideo = async (opts: {
    prompt: string;
    aspectRatio: '16:9' | '9:16';
    duration: string;
    resolution: '360p' | '720p' | '1080p';
  }) => {
    setVideoError(null);
    setIsVideoGenerating(true);
    try {
      const resp = await fetch('/api/media/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      });
      const data = (await resp.json()) as {
        videoUrl?: string;
        interactionId?: string;
        modelId?: string;
        error?: string;
      };
      if (!resp.ok || !data.videoUrl) {
        throw new Error(data.error || 'Video generation failed.');
      }

      playSuccessSound();
      const clip: GeneratedVideoItem = {
        id: `vid-${Date.now()}`,
        prompt: opts.prompt,
        videoUrl: data.videoUrl,
        aspectRatio: opts.aspectRatio,
        duration: opts.duration,
        resolution: opts.resolution,
        modelId: data.modelId || 'gemini-omni-1.2-flash',
        interactionId: data.interactionId,
        createdAt: new Date().toISOString(),
      };
      setVideos((prev) => [clip, ...prev]);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setIsVideoGenerating(false);
    }
  };

  const handleCreateCustomPlugin = (
    input: Omit<PluginDefinition, 'id' | 'isBuiltin'>,
  ) => {
    const newPlugin: PluginDefinition = {
      ...input,
      id: `custom_${Date.now()}`,
      isBuiltin: false,
    };
    setCustomPlugins((prev) => [newPlugin, ...prev]);
    if (activeThread) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? { ...t, activePluginIds: [...t.activePluginIds, newPlugin.id] }
            : t,
        ),
      );
    }
  };

  const handleDeleteCustomPlugin = (pluginId: string) => {
    setCustomPlugins((prev) => prev.filter((p) => p.id !== pluginId));
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        activePluginIds: t.activePluginIds.filter((id) => id !== pluginId),
      })),
    );
  };

  const handleUsePluginInChat = (plugin: PluginDefinition) => {
    if (activeThread && !activeThread.activePluginIds.includes(plugin.id)) {
      handleToggleThreadPlugin(plugin.id);
    }
    setActiveView('chat');
  };

  const configuredProviderCount = providers.filter((p) => p.configured).length;
  const activeMemoryCount = memories.filter((m) => m.enabled).length;
  const currentStyleId =
    activeView === 'apps' ? appStyleId : activeThread?.styleId ?? 'style_default';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#FAFAFA] text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      <div className="flex h-full w-full overflow-hidden">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          threads={threads}
          activeThreadId={activeThread?.id ?? ''}
          onSelectThread={setActiveThreadId}
          onCreateThread={handleCreateThread}
          onOpenThreadActions={(thread) => setActionMenuThreadId(thread.id)}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          configuredProviderCount={configuredProviderCount}
          totalProviderCount={providers.length}
          activeConnectionCount={activeMcpServerIds.length + customConnections.length}
          activeMemoryCount={activeMemoryCount}
          onOpenMemory={() => setMemoryModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />

        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          <TopBar
            activeView={activeView}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />

          <main className="flex-1 overflow-hidden">
            {activeView === 'chat' && activeThread && (
              <ChatView
                thread={activeThread}
                plugins={allPlugins}
                mcpServers={allMcpServers}
                activeMcpServerIds={activeMcpServerIds}
                onToggleMcpServer={handleToggleThreadMcpServer}
                styles={allStyles}
                providers={providers}
                customModels={customModels}
                favoriteModelIds={favoriteModelIds}
                onToggleFavoriteModel={handleToggleFavoriteModel}
                onSelectModel={handleChangeModel}
                onChangeMode={handleChangeThreadMode}
                onSelectStyle={handleSelectStyle}
                onOpenStylesModal={() => setStyleModalOpen(true)}
                onOpenMemoryModal={() => setMemoryModalOpen(true)}
                onOpenConnections={handleOpenConnections}
                activeMemoryCount={activeMemoryCount}
                onToggleThreadPlugin={handleToggleThreadPlugin}
                pendingAttachments={pendingAttachments}
                onAddAttachments={handleAddAttachments}
                onRemoveAttachment={handleRemoveAttachment}
                prefillPrompt={chatPrefillPrompt}
                onConsumePrefill={() => setChatPrefillPrompt(null)}
                onSendMessage={handleSendChatMessage}
                isLoading={isChatLoading}
                errorBanner={chatError}
                onDismissError={() => setChatError(null)}
                onOpenCodeInAppStudio={handleOpenCodeInAppStudio}
                onNavigateProviders={() => setActiveView('providers')}
              />
            )}

            {activeView === 'apps' && (
              <AppStudioView
                apps={apps}
                activeAppId={activeAppId}
                onSelectApp={setActiveAppId}
                onCreateOrUpdateApp={handleCreateOrUpdateApp}
                onUpdateAppHtml={(id, html) =>
                  setApps((prev) =>
                    prev.map((a) => (a.id === id ? { ...a, html } : a)),
                  )
                }
                onDeleteApp={(id) => {
                  setApps((prev) => {
                    const next = prev.filter((a) => a.id !== id);
                    if (next.length === 0) return prev;
                    if (id === activeAppId) setActiveAppId(next[0].id);
                    return next;
                  });
                }}
                providers={providers}
                customModels={customModels}
                selectedModelId={appModelId}
                onChangeModel={handleChangeModel}
                appMode={appMode}
                onChangeAppMode={setAppMode}
                styles={allStyles}
                activeStyleId={appStyleId}
                onOpenStylesModal={() => setStyleModalOpen(true)}
                isGenerating={isAppGenerating}
                error={appError}
                onDismissError={() => setAppError(null)}
              />
            )}

            {activeView === 'images' && (
              <ImageStudioView
                images={images}
                onGenerateImage={handleGenerateImage}
                onDeleteImage={(id) =>
                  setImages((prev) => prev.filter((img) => img.id !== id))
                }
                isGenerating={isImageGenerating}
                error={imageError}
                onDismissError={() => setImageError(null)}
              />
            )}

            {activeView === 'videos' && (
              <VideoStudioView
                videos={videos}
                onGenerateVideo={handleGenerateVideo}
                onDeleteVideo={(id) =>
                  setVideos((prev) => prev.filter((v) => v.id !== id))
                }
                isGenerating={isVideoGenerating}
                error={videoError}
                onDismissError={() => setVideoError(null)}
              />
            )}

            {activeView === 'plugins' && (
              <PluginsView
                plugins={allPlugins}
                activePluginIds={activeThread?.activePluginIds ?? []}
                onTogglePlugin={handleToggleThreadPlugin}
                onCreatePlugin={handleCreateCustomPlugin}
                onDeletePlugin={handleDeleteCustomPlugin}
                onUsePluginInChat={handleUsePluginInChat}
              />
            )}

            {activeView === 'connections' && (
              <ConnectionsView
                initialTab={connectionsTab}
                mcpServers={allMcpServers}
                activeMcpServerIds={activeMcpServerIds}
                onToggleMcpServer={handleToggleThreadMcpServer}
                onAddMcpServer={handleAddMcpServer}
                onUpdateMcpServer={handleUpdateMcpServer}
                onDeleteMcpServer={handleDeleteMcpServer}
                onUseMcpInChat={handleUseMcpInChat}
                customConnections={customConnections}
                onAddCustomConnection={handleAddCustomConnection}
                onUpdateCustomConnection={handleUpdateCustomConnection}
                onDeleteCustomConnection={handleDeleteCustomConnection}
                onUseCustomAiInChat={handleUseCustomAiInChat}
                onAttachWorkspaceFileToChat={handleAttachWorkspaceFileToChat}
                robloxChannelId={robloxChannelId}
                onChangeRobloxChannelId={setRobloxChannelId}
                onUseRobloxPresetInChat={handleUseRobloxPresetInChat}
              />
            )}

            {activeView === 'providers' && (
              <ProvidersView
                providers={providers}
                onRefreshProviders={() => void fetchProviders()}
                onSelectModelAndNavigate={(modelId, targetView) => {
                  if (targetView === 'chat' && activeThread) {
                    setThreads((prev) =>
                      prev.map((t) =>
                        t.id === activeThread.id ? { ...t, modelId } : t,
                      ),
                    );
                  }
                  setActiveView(targetView);
                }}
                isRefreshing={isRefreshingProviders}
              />
            )}
          </main>
        </div>

        <StyleModal
          open={styleModalOpen}
          onClose={() => setStyleModalOpen(false)}
          styles={allStyles}
          activeStyleId={currentStyleId}
          onSelectStyle={handleSelectStyle}
          onCreateStyle={handleCreateStyle}
          onDeleteStyle={handleDeleteStyle}
        />

        <MemoryModal
          open={memoryModalOpen}
          onClose={() => setMemoryModalOpen(false)}
          memories={memories}
          onAddMemory={handleAddMemory}
          onToggleMemory={handleToggleMemory}
          onDeleteMemory={handleDeleteMemory}
        />

        <SettingsModal
          open={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          isDark={isDark}
          onToggleTheme={(dark) => setIsDark(dark)}
          soundEnabled={soundEnabled}
          onToggleSound={(enabled) => {
            setSoundEnabled(enabled);
            setSoundEffectsEnabled(enabled);
            if (enabled) playClickSound();
          }}
          defaultMode={defaultChatMode}
          onChangeDefaultMode={setDefaultChatMode}
          archivedThreads={archivedThreads}
          onUnarchiveThread={(id) => handleToggleArchiveThread(id, false)}
          onDeleteThread={handleDeleteThread}
          onExportAllChats={handleExportAllChats}
          onResetWorkspace={handleResetWorkspace}
          configuredProviderCount={configuredProviderCount}
          totalProviderCount={providers.length}
          activeMemoryCount={activeMemoryCount}
          onNavigateView={setActiveView}
          onOpenMemory={() => setMemoryModalOpen(true)}
          onOpenStyles={() => setStyleModalOpen(true)}
        />

        <ThreadActionModal
          thread={actionMenuThread}
          onClose={() => setActionMenuThreadId(null)}
          onRename={handleRenameThread}
          onTogglePin={handleTogglePinThread}
          onDuplicate={handleDuplicateThread}
          onToggleArchive={handleToggleArchiveThread}
          onDelete={handleDeleteThread}
        />
      </div>
    </div>
  );
}
