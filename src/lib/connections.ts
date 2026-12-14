import type {
  ChatAttachment,
  CustomAiConnection,
  McpServerConfig,
  ModelSpec,
} from '../types/surge';

export const BUILTIN_MCP_SERVERS: McpServerConfig[] = [
  {
    id: 'mcp_surge_workspace',
    name: 'SurgeAI Workspace MCP',
    transport: 'builtin-workspace',
    url: '/api/mcp/workspace',
    description:
      'Built-in Model Context Protocol server exposing project file inspection, code search, and public URL fetching.',
    status: 'connected',
    statusMessage: '4 tools ready locally',
    isBuiltin: true,
    tools: [
      {
        name: 'list_workspace_files',
        description: 'List project source and public files available in the workspace.',
        inputSchema: {
          type: 'object',
          properties: {
            directory: {
              type: 'string',
              description: 'Relative subfolder such as src or src/components',
            },
          },
        },
      },
      {
        name: 'read_workspace_file',
        description: 'Read the text contents of a project file (src/, public/, or package.json).',
        inputSchema: {
          type: 'object',
          properties: {
            filePath: {
              type: 'string',
              description: 'Relative file path such as src/App.tsx',
            },
          },
          required: ['filePath'],
        },
      },
      {
        name: 'search_workspace_code',
        description: 'Search project source files for a symbol, keyword, or pattern.',
        inputSchema: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Keyword or identifier to search across src/',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'fetch_public_url',
        description: 'Fetch readable text from a public HTTP/HTTPS documentation or API page.',
        inputSchema: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description: 'Public https:// URL to retrieve',
            },
          },
          required: ['url'],
        },
      },
    ],
  },
  {
    id: 'mcp_roblox_studio',
    name: 'Roblox Studio MCP (RuStudio Bridge)',
    transport: 'builtin-roblox',
    url: '/api/mcp/roblox',
    description:
      'Live Roblox Studio & RuStudio bridge allowing AI to inspect your Explorer hierarchy, insert Scripts/LocalScripts, create Instances, and run Luau commands.',
    status: 'connected',
    statusMessage: '4 Studio MCP tools ready',
    isBuiltin: true,
    tools: [
      {
        name: 'roblox_get_studio_state',
        description:
          'Inspect the connected Roblox Studio place name, Explorer tree services/scripts, Output logs, and recent queued commands.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'roblox_create_script',
        description:
          'Queue creating or updating a Script, LocalScript, or ModuleScript with full Luau source code inside Roblox Studio.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Script name e.g. LeaderstatsManager',
            },
            scriptType: {
              type: 'string',
              description: 'Script, LocalScript, or ModuleScript',
            },
            parentPath: {
              type: 'string',
              description: 'Target parent path e.g. ServerScriptService or StarterPlayer.StarterPlayerScripts',
            },
            source: {
              type: 'string',
              description: 'Complete Luau source code for the script',
            },
          },
          required: ['name', 'source'],
        },
      },
      {
        name: 'roblox_create_instance',
        description:
          'Queue creating a Roblox Instance (Part, Model, Folder, RemoteEvent, ScreenGui, TextButton, etc.) in Studio Explorer.',
        inputSchema: {
          type: 'object',
          properties: {
            className: {
              type: 'string',
              description: 'Roblox className such as Part, Folder, RemoteEvent, ScreenGui',
            },
            name: {
              type: 'string',
              description: 'Instance name',
            },
            parentPath: {
              type: 'string',
              description: 'Parent service or path e.g. Workspace or ReplicatedStorage.Remotes',
            },
          },
          required: ['className', 'name'],
        },
      },
      {
        name: 'roblox_run_luau',
        description:
          'Queue a Luau command snippet for the connected Roblox Studio plugin to execute directly inside Studio.',
        inputSchema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Short label describing what this Luau snippet builds or edits',
            },
            code: {
              type: 'string',
              description: 'Valid Luau code to run inside Roblox Studio',
            },
          },
          required: ['code'],
        },
      },
    ],
  },
];

export interface McpStarterTemplate {
  id: string;
  name: string;
  url: string;
  description: string;
  authEnvVar?: string;
}

export const MCP_STARTER_TEMPLATES: McpStarterTemplate[] = [
  {
    id: 'tpl_rustudio',
    name: 'RuStudio / Roblox MCP (Local)',
    url: 'http://localhost:3002/mcp',
    description: 'Connect a local RuStudio / Roblox Studio MCP desktop server on port 3002.',
  },
  {
    id: 'tpl_context7',
    name: 'Context7 Docs MCP',
    url: 'https://mcp.context7.com/mcp',
    description: 'Live up-to-date library & SDK documentation via remote Streamable HTTP MCP.',
  },
  {
    id: 'tpl_github',
    name: 'GitHub MCP',
    url: 'https://api.githubcopilot.com/mcp/',
    description: 'Inspect repositories, pull requests, issues, and code via GitHub MCP.',
    authEnvVar: 'GITHUB_MCP_TOKEN',
  },
  {
    id: 'tpl_linear',
    name: 'Linear MCP',
    url: 'https://mcp.linear.app/mcp',
    description: 'Read and manage Linear issues, cycles, and project roadmaps.',
    authEnvVar: 'LINEAR_MCP_TOKEN',
  },
  {
    id: 'tpl_local_mcp',
    name: 'Local MCP Server',
    url: 'http://localhost:3100/mcp',
    description: 'Connect any locally running Streamable HTTP / JSON-RPC 2.0 MCP server.',
  },
];

export interface CustomAiTemplate {
  id: string;
  name: string;
  baseUrl: string;
  modelId: string;
  protocol: 'openai-compatible' | 'anthropic-compatible';
  authEnvVar?: string;
  contextWindow: string;
  description: string;
}

export const CUSTOM_AI_TEMPLATES: CustomAiTemplate[] = [
  {
    id: 'tpl_ollama',
    name: 'Ollama (Local)',
    baseUrl: 'http://localhost:11434/v1',
    modelId: 'llama3.2',
    protocol: 'openai-compatible',
    contextWindow: '128K',
    description: 'Local Ollama OpenAI-compatible server running open-weight models.',
  },
  {
    id: 'tpl_lmstudio',
    name: 'LM Studio (Local)',
    baseUrl: 'http://localhost:1234/v1',
    modelId: 'local-model',
    protocol: 'openai-compatible',
    contextWindow: '64K',
    description: 'Local LM Studio inference server on port 1234.',
  },
  {
    id: 'tpl_together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    modelId: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    protocol: 'openai-compatible',
    authEnvVar: 'TOGETHER_API_KEY',
    contextWindow: '128K',
    description: 'Serverless Llama, Qwen, and DeepSeek models via Together AI.',
  },
  {
    id: 'tpl_fireworks',
    name: 'Fireworks AI',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    modelId: 'accounts/fireworks/models/deepseek-v3',
    protocol: 'openai-compatible',
    authEnvVar: 'FIREWORKS_API_KEY',
    contextWindow: '128K',
    description: 'High-throughput OpenAI-compatible inference on Fireworks AI.',
  },
  {
    id: 'tpl_huggingface',
    name: 'Hugging Face Router',
    baseUrl: 'https://router.huggingface.co/v1',
    modelId: 'Qwen/Qwen2.5-72B-Instruct',
    protocol: 'openai-compatible',
    authEnvVar: 'HF_TOKEN',
    contextWindow: '128K',
    description: 'Connect any open model hosted on Hugging Face Inference Providers.',
  },
];

const ENV_VAR_PATTERN = /^[A-Z][A-Z0-9_]{1,63}$/;

export function validateMcpServerInput(input: {
  name: string;
  url: string;
  authEnvVar?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const url = input.url.trim();
  const authEnvVar = input.authEnvVar?.trim() ?? '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Server name must be 2–80 characters.';
  }

  if (!url) {
    errors.url = 'MCP server endpoint URL is required.';
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.url = 'URL must start with http:// or https://.';
      }
    } catch {
      errors.url = 'Enter a valid http:// or https:// MCP endpoint URL.';
    }
  }

  if (authEnvVar && !ENV_VAR_PATTERN.test(authEnvVar)) {
    errors.authEnvVar = 'Secret name must be uppercase letters/numbers/underscores (e.g. GITHUB_MCP_TOKEN).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCustomAiInput(input: {
  name: string;
  baseUrl: string;
  modelId: string;
  authEnvVar?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const baseUrl = input.baseUrl.trim();
  const modelId = input.modelId.trim();
  const authEnvVar = input.authEnvVar?.trim() ?? '';

  if (name.length < 2 || name.length > 80) {
    errors.name = 'Connection name must be 2–80 characters.';
  }

  if (!baseUrl) {
    errors.baseUrl = 'Endpoint Base URL is required.';
  } else {
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.baseUrl = 'Base URL must start with http:// or https://.';
      }
    } catch {
      errors.baseUrl = 'Enter a valid http:// or https:// endpoint URL.';
    }
  }

  if (modelId.length < 1 || modelId.length > 140) {
    errors.modelId = 'Enter the target Model ID (e.g. llama3.2 or gpt-4o).';
  }

  if (authEnvVar && !ENV_VAR_PATTERN.test(authEnvVar)) {
    errors.authEnvVar = 'Secret name must be uppercase letters/numbers/underscores (e.g. TOGETHER_API_KEY).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function normalizeOpenAIChatUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/chat/completions')) return trimmed;
  return `${trimmed}/chat/completions`;
}

export function normalizeAnthropicMessagesUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/v1/messages') || trimmed.endsWith('/messages')) return trimmed;
  if (trimmed.endsWith('/v1')) return `${trimmed}/messages`;
  return `${trimmed}/v1/messages`;
}

export function customConnectionsToModels(
  connections: CustomAiConnection[],
): ModelSpec[] {
  return connections.map((conn) => ({
    id: `custom:${conn.id}`,
    provider: 'custom',
    label: conn.name,
    variant: conn.modelId,
    description: conn.description || `Connected endpoint (${conn.baseUrl})`,
    modalities: ['chat', 'apps'],
    contextWindow: conn.contextWindow || '128K',
  }));
}

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'jsonl', 'csv', 'tsv', 'xml', 'yaml', 'yml',
  'toml', 'ini', 'env', 'log', 'sql', 'graphql', 'gql', 'html', 'htm', 'css',
  'scss', 'less', 'js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'py', 'rb', 'go',
  'rs', 'java', 'kt', 'swift', 'c', 'cpp', 'h', 'hpp', 'cs', 'php', 'sh',
  'bash', 'zsh', 'dockerfile', 'makefile', 'svg',
]);

export function classifyAttachmentKind(
  fileName: string,
  mimeType: string,
): ChatAttachment['kind'] {
  const mime = mimeType.toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

  if (mime.startsWith('image/') && !mime.includes('svg')) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    mime.includes('javascript') ||
    mime.includes('typescript') ||
    mime.includes('yaml') ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'binary';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildAttachmentPromptContext(
  attachments: ChatAttachment[],
  maxCharsPerFile = 24_000,
): string {
  if (!attachments || attachments.length === 0) return '';

  const blocks = attachments.map((att) => {
    if (att.kind === 'text' && att.textContent) {
      const content =
        att.textContent.length > maxCharsPerFile
          ? `${att.textContent.slice(0, maxCharsPerFile)}\n\n[...truncated to ${maxCharsPerFile} characters...]`
          : att.textContent;
      return `<attached_file name="${att.name}" mime="${att.mimeType}" size="${formatFileSize(att.sizeBytes)}">\n${content}\n</attached_file>`;
    }
    return `<attached_file name="${att.name}" mime="${att.mimeType}" size="${formatFileSize(att.sizeBytes)}" kind="${att.kind}" />`;
  });

  return blocks.join('\n\n');
}

export function stripHeavyAttachmentPayloads(
  attachments?: ChatAttachment[],
): ChatAttachment[] | undefined {
  if (!attachments || attachments.length === 0) return undefined;
  return attachments.map((att) => ({
    id: att.id,
    name: att.name,
    mimeType: att.mimeType,
    sizeBytes: att.sizeBytes,
    kind: att.kind,
    textContent: att.textContent ? att.textContent.slice(0, 600) : undefined,
  }));
}

export function buildMcpPromptInstructions(
  servers: McpServerConfig[],
  activeServerIds: string[],
): string {
  const active = servers.filter((s) => activeServerIds.includes(s.id));
  if (active.length === 0) return '';

  const lines = active.map((srv) => {
    const toolList =
      srv.tools.length > 0
        ? srv.tools
            .map((t) => `  - ${t.name}${t.description ? `: ${t.description}` : ''}`)
            .join('\n')
        : '  - (No tools discovered yet; inspect server tools first)';
    return `MCP Server "${srv.name}" (${srv.url}):\n${toolList}`;
  });

  return `Connected MCP Servers active for this chat:\n${lines.join('\n\n')}`;
}
