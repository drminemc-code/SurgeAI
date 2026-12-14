export type WorkspaceView =
  | 'chat'
  | 'apps'
  | 'images'
  | 'videos'
  | 'plugins'
  | 'connections'
  | 'providers';

export type ProviderId =
  | 'gemini'
  | 'anthropic'
  | 'openai'
  | 'xai'
  | 'deepseek'
  | 'mistral'
  | 'perplexity'
  | 'groq'
  | 'openrouter'
  | 'cohere'
  | 'custom';

export type ModelModality = 'chat' | 'apps' | 'image' | 'video' | 'audio';

export type IntelligenceMode = 'fast' | 'build' | 'smart' | 'pro' | 'ultra';

export type DesignThemeId =
  | 'liquid-glass'
  | 'ocean-neon'
  | 'frosted-sky'
  | 'royal-obsidian';

export interface DesignThemeSpec {
  id: DesignThemeId;
  label: string;
  description: string;
  swatchClass: string;
}

export type MemoryCategory = 'preference' | 'project' | 'style' | 'fact';

export interface UserMemory {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  enabled: boolean;
  createdAt: string;
}

export interface IntelligenceModeSpec {
  id: IntelligenceMode;
  label: string;
  shortDesc: string;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH';
  systemDirective: string;
}

export interface StylePreset {
  id: string;
  name: string;
  category: 'chat' | 'design' | 'custom';
  description: string;
  promptDirective: string;
  isBuiltin: boolean;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  label: string;
  variant?: string;
  description: string;
  modalities: ModelModality[];
  contextWindow: string;
  requiresPaidKey?: boolean;
}

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  vendor: string;
  envVar: string;
  docsUrl: string;
  description: string;
  capabilities: ModelModality[];
}

export interface ProviderStatus extends ProviderMeta {
  configured: boolean;
  models: ModelSpec[];
}

export interface PluginInvocation {
  pluginId: string;
  pluginName: string;
  input: string;
  output: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'text' | 'image' | 'pdf' | 'binary';
  textContent?: string;
  dataBase64?: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelId?: string;
  provider?: ProviderId;
  mode?: IntelligenceMode;
  styleName?: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  pluginCalls?: PluginInvocation[];
  sources?: GroundingSource[];
  error?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  modelId: string;
  mode: IntelligenceMode;
  styleId: string;
  activePluginIds: string[];
  activeMcpServerIds?: string[];
  messages: ChatMessage[];
  updatedAt: string;
  pinned?: boolean;
  archived?: boolean;
}

export interface GeneratedApp {
  id: string;
  title: string;
  prompt: string;
  summary: string;
  html: string;
  modelId: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedImageItem {
  id: string;
  prompt: string;
  imageUrl: string;
  aspectRatio: '1:1' | '16:9' | '4:3' | '9:16';
  resolution: string;
  modelId: string;
  createdAt: string;
}

export interface GeneratedVideoItem {
  id: string;
  prompt: string;
  videoUrl: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  resolution: string;
  modelId: string;
  interactionId?: string;
  createdAt: string;
}

export interface PluginDefinition {
  id: string;
  name: string;
  category: 'grounding' | 'compute' | 'developer' | 'custom';
  description: string;
  instructions: string;
  enabledByDefault: boolean;
  isBuiltin: boolean;
  samplePrompt: string;
}

export interface McpToolSpec {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpServerConfig {
  id: string;
  name: string;
  transport: 'http' | 'builtin-workspace' | 'builtin-roblox';
  url: string;
  description: string;
  authEnvVar?: string;
  tools: McpToolSpec[];
  lastTestedAt?: string;
  status?: 'ready' | 'connected' | 'error';
  statusMessage?: string;
  isBuiltin?: boolean;
}

export interface CustomAiConnection {
  id: string;
  name: string;
  baseUrl: string;
  modelId: string;
  protocol: 'openai-compatible' | 'anthropic-compatible';
  authEnvVar?: string;
  contextWindow: string;
  description: string;
  status?: 'untested' | 'connected' | 'error';
  statusMessage?: string;
  lastTestedAt?: string;
}

export interface RobloxExplorerNode {
  name: string;
  className: string;
  path: string;
  childCount?: number;
  sourcePreview?: string;
}

export type RobloxCommandAction = 'create_script' | 'create_instance' | 'run_luau';

export interface RobloxStudioCommand {
  id: string;
  channelId: string;
  action: RobloxCommandAction;
  title: string;
  payload: {
    parentPath?: string;
    name?: string;
    scriptType?: 'Script' | 'LocalScript' | 'ModuleScript';
    className?: string;
    source?: string;
    properties?: Record<string, unknown>;
    code?: string;
  };
  status: 'queued' | 'applied' | 'error';
  resultMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface RobloxStudioSessionState {
  channelId: string;
  connected: boolean;
  studioName: string;
  placeName: string;
  placeId?: string;
  lastHeartbeatAt?: string;
  explorer: RobloxExplorerNode[];
  outputLogs: string[];
  commands: RobloxStudioCommand[];
}
