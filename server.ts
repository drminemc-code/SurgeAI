import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FunctionDeclaration,
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type Tool,
} from '@google/genai';
import {
  AI_MODELS,
  PROVIDERS,
  getModelById,
  getProviderMeta,
} from './src/lib/models.ts';
import {
  BUILTIN_PLUGINS,
  buildPluginSystemInstructions,
  evaluateSafeMathExpression,
  validateJsonPayload,
} from './src/lib/plugins.ts';
import {
  BUILTIN_STYLES,
  buildMemoryPrompt,
  buildModeAndStylePrompt,
  getModeSpec,
} from './src/lib/modesAndStyles.ts';
import { extractHtmlDocument } from './src/lib/appExtractor.ts';
import {
  BUILTIN_MCP_SERVERS,
  buildAttachmentPromptContext,
  buildMcpPromptInstructions,
  normalizeAnthropicMessagesUrl,
  normalizeOpenAIChatUrl,
} from './src/lib/connections.ts';
import {
  callMcpServerTool,
  inspectMcpServer,
  listWorkspaceProjectFiles,
  readWorkspaceProjectFile,
} from './src/lib/mcpBridge.ts';
import { buildRobloxExplorerSummary } from './src/lib/robloxBridge.ts';
import {
  disconnectRobloxSession,
  enqueueRobloxCommand,
  getQueuedRobloxCommands,
  getRobloxSessionState,
  recordRobloxHeartbeat,
  reportRobloxCommandResult,
} from './src/lib/robloxServerStore.ts';
import type {
  ChatAttachment,
  CustomAiConnection,
  GroundingSource,
  IntelligenceMode,
  McpServerConfig,
  PluginDefinition,
  PluginInvocation,
  ProviderId,
  RobloxCommandAction,
  RobloxExplorerNode,
  RobloxStudioCommand,
  StylePreset,
  UserMemory,
} from './src/types/surge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getEnvKey(envVar: string): string | null {
  const raw = process.env[envVar]?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY' || raw === 'MY_APP_URL') {
    return null;
  }
  return raw;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getEnvKey('GEMINI_API_KEY');
  if (!apiKey) {
    throw new ApiHttpError(
      400,
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run Gemini models.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatProviderError(err: unknown, providerName: string): { status: number; message: string } {
  if (err instanceof ApiHttpError) {
    return { status: err.status, message: err.message };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: `${providerName} returned permission denied (403). Check your API key or select a billing-enabled key in Settings > Secrets.`,
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: `${providerName} quota or rate limit reached (429). If using a paid-tier model, select a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('400')) {
    return {
      status: 400,
      message: `${providerName} rejected the request: ${msg}`,
    };
  }
  return {
    status: 500,
    message: `${providerName} request failed: ${msg}`,
  };
}

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: ChatAttachment[];
}

function buildMessageTextWithAttachments(msg: IncomingChatMessage): string {
  const attCtx = msg.attachments?.length ? buildAttachmentPromptContext(msg.attachments) : '';
  if (!attCtx) return msg.content;
  return [msg.content, attCtx].filter(Boolean).join('\n\n');
}

async function runOpenAICompatibleChat(opts: {
  url: string;
  apiKey?: string | null;
  model: string;
  systemPrompt: string;
  messages: IncomingChatMessage[];
  extraHeaders?: Record<string, string>;
}): Promise<string> {
  const payloadMessages = [
    ...(opts.systemPrompt ? [{ role: 'system', content: opts.systemPrompt }] : []),
    ...opts.messages.map((m) => {
      const textBody = buildMessageTextWithAttachments(m);
      const imageAtts = (m.attachments ?? []).filter((a) => a.kind === 'image' && a.dataBase64);
      if (m.role === 'user' && imageAtts.length > 0) {
        return {
          role: m.role,
          content: [
            { type: 'text', text: textBody || 'Analyze the attached image(s).' },
            ...imageAtts.map((img) => ({
              type: 'image_url',
              image_url: {
                url: `data:${img.mimeType || 'image/png'};base64,${img.dataBase64}`,
              },
            })),
          ],
        };
      }
      return { role: m.role, content: textBody };
    }),
  ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.extraHeaders ?? {}),
  };
  if (opts.apiKey) {
    headers.Authorization = `Bearer ${opts.apiKey}`;
  }

  const response = await fetch(opts.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: opts.model,
      messages: payloadMessages,
    }),
    signal: AbortSignal.timeout(90_000),
  });

  const data = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new ApiHttpError(
      response.status,
      data.error?.message || `Upstream API responded with status ${response.status}`,
    );
  }

  return data.choices?.[0]?.message?.content ?? '';
}

async function runAnthropicChat(opts: {
  url?: string;
  apiKey?: string | null;
  model: string;
  systemPrompt: string;
  messages: IncomingChatMessage[];
}): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'anthropic-version': '2023-06-01',
  };
  if (opts.apiKey) {
    headers['x-api-key'] = opts.apiKey;
  }

  const response = await fetch(opts.url || 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 4096,
      ...(opts.systemPrompt ? { system: opts.systemPrompt } : {}),
      messages: opts.messages.map((m) => {
        const textBody = buildMessageTextWithAttachments(m);
        const imageAtts = (m.attachments ?? []).filter((a) => a.kind === 'image' && a.dataBase64);
        if (m.role === 'user' && imageAtts.length > 0) {
          return {
            role: m.role,
            content: [
              ...imageAtts.map((img) => ({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: img.mimeType || 'image/png',
                  data: img.dataBase64,
                },
              })),
              { type: 'text', text: textBody || 'Analyze the attached image(s).' },
            ],
          };
        }
        return { role: m.role, content: textBody };
      }),
    }),
    signal: AbortSignal.timeout(90_000),
  });

  const data = (await response.json().catch(() => ({}))) as {
    content?: Array<{ type?: string; text?: string }>;
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new ApiHttpError(
      response.status,
      data.error?.message || `Anthropic responded with status ${response.status}`,
    );
  }

  return (data.content ?? [])
    .filter((b) => b.type === 'text' && b.text)
    .map((b) => b.text)
    .join('\n');
}

const evaluateMathTool: FunctionDeclaration = {
  name: 'evaluate_math',
  description: 'Evaluate a mathematical arithmetic expression safely and return the exact result.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      expression: {
        type: Type.STRING,
        description: 'Arithmetic expression such as (1250 * 1.08^3) - 1250',
      },
    },
    required: ['expression'],
  },
};

const validateJsonTool: FunctionDeclaration = {
  name: 'validate_json',
  description: 'Validate and pretty-print a JSON string payload.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      json: {
        type: Type.STRING,
        description: 'The JSON string to validate and format.',
      },
    },
    required: ['json'],
  },
};

function buildGeminiSchemaFromJson(schema?: Record<string, unknown>) {
  const propsRaw = (schema?.properties ?? {}) as Record<string, { type?: string; description?: string }>;
  const properties: Record<string, { type: Type; description?: string }> = {};
  for (const [key, val] of Object.entries(propsRaw)) {
    properties[key] = {
      type: val?.type === 'number' || val?.type === 'integer'
        ? Type.NUMBER
        : val?.type === 'boolean'
          ? Type.BOOLEAN
          : Type.STRING,
      description: val?.description,
    };
  }
  const required = Array.isArray(schema?.required)
    ? schema.required.filter((r): r is string => typeof r === 'string')
    : undefined;
  return {
    type: Type.OBJECT,
    properties,
    ...(required && required.length > 0 ? { required } : {}),
  };
}

async function runGeminiChat(opts: {
  model: string;
  systemPrompt: string;
  messages: IncomingChatMessage[];
  activePluginIds: string[];
  activeMcpServers?: McpServerConfig[];
  robloxChannelId?: string;
  mode?: IntelligenceMode;
}): Promise<{
  text: string;
  pluginCalls: PluginInvocation[];
  sources: GroundingSource[];
}> {
  const ai = getGeminiClient();

  const contents: Content[] = opts.messages.map((m) => {
    const parts: Content['parts'] = [];
    const textBody = buildMessageTextWithAttachments(m);
    if (textBody) {
      parts.push({ text: textBody });
    }
    for (const att of m.attachments ?? []) {
      if ((att.kind === 'image' || att.kind === 'pdf') && att.dataBase64) {
        parts.push({
          inlineData: {
            mimeType: att.mimeType || (att.kind === 'pdf' ? 'application/pdf' : 'image/png'),
            data: att.dataBase64,
          },
        });
      }
    }
    if (parts.length === 0) {
      parts.push({ text: 'Analyze the attached file(s).' });
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const tools: Tool[] = [];
  const fnDecls: FunctionDeclaration[] = [];

  const hasWebSearch = opts.activePluginIds.includes('web_search');
  const hasUrlReader = opts.activePluginIds.includes('url_reader');
  const hasMath = opts.activePluginIds.includes('precision_math');
  const hasJson = opts.activePluginIds.includes('json_architect');

  if (hasWebSearch) tools.push({ googleSearch: {} });
  if (hasUrlReader) tools.push({ urlContext: {} });
  if (hasMath) fnDecls.push(evaluateMathTool);
  if (hasJson) fnDecls.push(validateJsonTool);

  const mcpToolMap = new Map<string, { server: McpServerConfig; toolName: string }>();
  for (const srv of opts.activeMcpServers ?? []) {
    for (const tool of srv.tools ?? []) {
      const safeName = `mcp_${srv.id.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 14)}_${tool.name.replace(/[^a-zA-Z0-9_]/g, '_')}`.slice(0, 62);
      if (mcpToolMap.has(safeName)) continue;
      mcpToolMap.set(safeName, { server: srv, toolName: tool.name });
      fnDecls.push({
        name: safeName,
        description: `[MCP: ${srv.name}] ${tool.description || tool.name}`,
        parameters: buildGeminiSchemaFromJson(tool.inputSchema),
      });
    }
  }

  if (fnDecls.length > 0) {
    tools.push({ functionDeclarations: fnDecls });
  }

  const hasBuiltinTools = hasWebSearch || hasUrlReader;
  const hasFunctionTools = fnDecls.length > 0;

  const config: Record<string, unknown> = {};
  if (opts.systemPrompt) {
    config.systemInstruction = opts.systemPrompt;
  }
  if (tools.length > 0) {
    config.tools = tools;
  }
  if (hasBuiltinTools && hasFunctionTools) {
    config.toolConfig = { includeServerSideToolInvocations: true };
  }
  if (opts.mode && (opts.model === 'gemini-4-hydrogen' || opts.model === 'gemini-4-neon')) {
    const levelMap: Record<'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH', ThinkingLevel> = {
      LOW: ThinkingLevel.LOW,
      MEDIUM: ThinkingLevel.MEDIUM,
      HIGH: ThinkingLevel.HIGH,
      XHIGH: ThinkingLevel.XHIGH,
    };
    const spec = getModeSpec(opts.mode);
    config.thinkingConfig = { thinkingLevel: levelMap[spec.thinkingLevel] };
  }

  let response = await ai.models.generateContent({
    model: opts.model,
    contents,
    config,
  });

  const pluginCalls: PluginInvocation[] = [];

  // Handle up to 3 tool call round-trips
  let workingContents = [...contents];
  for (let turn = 0; turn < 3; turn++) {
    const calls = response.functionCalls;
    if (!calls || calls.length === 0) break;

    const modelContent = response.candidates?.[0]?.content;
    if (!modelContent) break;

    const fnResponseParts = [];
    for (const call of calls) {
      let resultPayload: Record<string, unknown> = {};
      let pluginName = call.name ?? 'tool';
      let inputSummary = JSON.stringify(call.args ?? {});
      let outputSummary = '';

      if (call.name === 'evaluate_math') {
        pluginName = 'Precision Math';
        const expr = String((call.args as Record<string, unknown>)?.expression ?? '');
        inputSummary = expr;
        const evalRes = evaluateSafeMathExpression(expr);
        resultPayload = evalRes;
        outputSummary = evalRes.ok ? String(evalRes.formatted) : `Error: ${evalRes.error}`;
      } else if (call.name === 'validate_json') {
        pluginName = 'JSON Architect';
        const rawJson = String((call.args as Record<string, unknown>)?.json ?? '');
        inputSummary = rawJson.slice(0, 140);
        const jsonRes = validateJsonPayload(rawJson);
        resultPayload = jsonRes;
        outputSummary = jsonRes.summary + (jsonRes.error ? `: ${jsonRes.error}` : '');
      } else if (call.name && mcpToolMap.has(call.name)) {
        const entry = mcpToolMap.get(call.name)!;
        pluginName = `${entry.server.name} · ${entry.toolName}`;
        const mcpRes = await callMcpServerTool({
          server: entry.server,
          toolName: entry.toolName,
          args: (call.args as Record<string, unknown>) ?? {},
          workspaceRoot: __dirname,
          resolveEnvKey: getEnvKey,
          robloxChannelId: opts.robloxChannelId,
        });
        resultPayload = mcpRes;
        outputSummary = mcpRes.output.slice(0, 180);
      }

      pluginCalls.push({
        pluginId: call.name ?? 'tool',
        pluginName,
        input: inputSummary,
        output: outputSummary,
      });

      fnResponseParts.push({
        functionResponse: {
          id: call.id,
          name: call.name ?? 'tool',
          response: resultPayload,
        },
      });
    }

    workingContents = [
      ...workingContents,
      modelContent,
      { role: 'user', parts: fnResponseParts },
    ];

    response = await ai.models.generateContent({
      model: opts.model,
      contents: workingContents,
      config,
    });
  }

  const sources: GroundingSource[] = [];
  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of rawChunks) {
    const web = (chunk as { web?: { uri?: string; title?: string } }).web;
    if (web?.uri) {
      sources.push({
        title: web.title || web.uri,
        uri: web.uri,
      });
    }
  }

  return {
    text: response.text ?? '',
    pluginCalls,
    sources,
  };
}

async function routeProviderText(opts: {
  provider: ProviderId;
  model: string;
  systemPrompt: string;
  messages: IncomingChatMessage[];
  activePluginIds: string[];
  activeMcpServers?: McpServerConfig[];
  robloxChannelId?: string;
  customConnection?: CustomAiConnection;
  mode?: IntelligenceMode;
}): Promise<{
  text: string;
  pluginCalls: PluginInvocation[];
  sources: GroundingSource[];
}> {
  if (opts.provider === 'custom') {
    const conn = opts.customConnection;
    if (!conn) {
      throw new ApiHttpError(400, 'Custom AI connection not found.');
    }
    const envName = conn.authEnvVar?.trim();
    const apiKey = envName ? getEnvKey(envName) : null;
    if (envName && !apiKey) {
      throw new ApiHttpError(
        400,
        `${conn.name} requires secret ${envName}. Add it in Settings > Secrets.`,
      );
    }

    if (conn.protocol === 'anthropic-compatible') {
      const text = await runAnthropicChat({
        url: normalizeAnthropicMessagesUrl(conn.baseUrl),
        apiKey,
        model: conn.modelId,
        systemPrompt: opts.systemPrompt,
        messages: opts.messages,
      });
      return { text, pluginCalls: [], sources: [] };
    }

    const text = await runOpenAICompatibleChat({
      url: normalizeOpenAIChatUrl(conn.baseUrl),
      apiKey,
      model: conn.modelId,
      systemPrompt: opts.systemPrompt,
      messages: opts.messages,
    });
    return { text, pluginCalls: [], sources: [] };
  }

  if (opts.provider === 'gemini') {
    return runGeminiChat({
      model: opts.model,
      systemPrompt: opts.systemPrompt,
      messages: opts.messages,
      activePluginIds: opts.activePluginIds,
      activeMcpServers: opts.activeMcpServers,
      robloxChannelId: opts.robloxChannelId,
      mode: opts.mode,
    });
  }

  const meta = getProviderMeta(opts.provider);
  const envVar = meta?.envVar ?? 'API_KEY';
  const apiKey = getEnvKey(envVar);
  if (!apiKey) {
    throw new ApiHttpError(
      400,
      `${meta?.name ?? opts.provider} requires ${envVar}. Add it in Settings > Secrets or switch the model selector to Google Gemini.`,
    );
  }

  if (opts.provider === 'anthropic') {
    const text = await runAnthropicChat({
      apiKey,
      model: opts.model,
      systemPrompt: opts.systemPrompt,
      messages: opts.messages,
    });
    return { text, pluginCalls: [], sources: [] };
  }

  const endpointMap: Record<Exclude<ProviderId, 'gemini' | 'anthropic' | 'custom'>, string> = {
    openai: 'https://api.openai.com/v1/chat/completions',
    xai: 'https://api.x.ai/v1/chat/completions',
    deepseek: 'https://api.deepseek.com/chat/completions',
    mistral: 'https://api.mistral.ai/v1/chat/completions',
    perplexity: 'https://api.perplexity.ai/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    cohere: 'https://api.cohere.ai/compatibility/v1/chat/completions',
  };

  const extraHeaders =
    opts.provider === 'openrouter'
      ? {
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'SurgeAI',
        }
      : undefined;

  const text = await runOpenAICompatibleChat({
    url: endpointMap[opts.provider],
    apiKey,
    model: opts.model,
    systemPrompt: opts.systemPrompt,
    messages: opts.messages,
    extraHeaders,
  });

  return { text, pluginCalls: [], sources: [] };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/providers', (_req: Request, res: Response) => {
    const providers = PROVIDERS.map((p) => ({
      ...p,
      configured: Boolean(getEnvKey(p.envVar)),
      models: AI_MODELS.filter((m) => m.provider === p.id),
    }));
    res.json({ providers });
  });

  app.post('/api/providers/test', async (req: Request, res: Response) => {
    try {
      const { providerId } = req.body as { providerId?: ProviderId };
      const meta = providerId ? getProviderMeta(providerId) : undefined;
      if (!meta) {
        res.status(400).json({ ok: false, message: 'Unknown provider.' });
        return;
      }
      const key = getEnvKey(meta.envVar);
      if (!key) {
        res.status(400).json({
          ok: false,
          message: `${meta.envVar} is not configured in Settings > Secrets yet.`,
        });
        return;
      }

      if (meta.id === 'gemini') {
        const ai = getGeminiClient();
        const check = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: 'Reply with OK.',
          config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        });
        res.json({
          ok: true,
          message: `Connected to ${meta.name} (${check.text?.trim() || 'Ready'}).`,
        });
        return;
      }

      res.json({
        ok: true,
        message: `${meta.envVar} is configured on the server and ready for requests.`,
      });
    } catch (err) {
      const formatted = formatProviderError(err, 'Provider Check');
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.get('/api/mcp/workspace/files', (_req: Request, res: Response) => {
    const files = listWorkspaceProjectFiles(__dirname);
    res.json({ files });
  });

  app.get('/api/mcp/workspace/file', (req: Request, res: Response) => {
    const filePath = typeof req.query.path === 'string' ? req.query.path : '';
    const result = readWorkspaceProjectFile(__dirname, filePath);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/mcp/inspect', async (req: Request, res: Response) => {
    try {
      const { server, robloxChannelId } = req.body as {
        server?: McpServerConfig;
        robloxChannelId?: string;
      };
      if (!server || !server.url) {
        res.status(400).json({ ok: false, tools: [], message: 'MCP server config is required.' });
        return;
      }
      const result = await inspectMcpServer({
        server,
        workspaceRoot: __dirname,
        resolveEnvKey: getEnvKey,
        robloxChannelId,
      });
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        tools: [],
        message: err instanceof Error ? err.message : 'Unable to inspect MCP server.',
      });
    }
  });

  app.post('/api/connections/test', async (req: Request, res: Response) => {
    try {
      const { connection } = req.body as { connection?: CustomAiConnection };
      if (!connection || !connection.baseUrl || !connection.modelId) {
        res.status(400).json({ ok: false, message: 'Endpoint URL and Model ID are required.' });
        return;
      }
      const envName = connection.authEnvVar?.trim();
      const apiKey = envName ? getEnvKey(envName) : null;
      if (envName && !apiKey) {
        res.status(400).json({
          ok: false,
          message: `Secret "${envName}" is not configured in Settings > Secrets yet.`,
        });
        return;
      }

      if (connection.protocol === 'anthropic-compatible') {
        const text = await runAnthropicChat({
          url: normalizeAnthropicMessagesUrl(connection.baseUrl),
          apiKey,
          model: connection.modelId,
          systemPrompt: 'Reply briefly with OK.',
          messages: [{ role: 'user', content: 'Ping' }],
        });
        res.json({
          ok: true,
          message: `Connected to ${connection.name} (${text.slice(0, 60) || 'Ready'}).`,
        });
        return;
      }

      const headers: Record<string, string> = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const modelsUrl = `${connection.baseUrl.trim().replace(/\/+$/, '')}/models`;
      const probe = await fetch(modelsUrl, {
        headers,
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null);

      if (probe && probe.ok) {
        res.json({
          ok: true,
          message: `Reachable (${connection.baseUrl}) · model "${connection.modelId}" ready.`,
        });
        return;
      }

      const text = await runOpenAICompatibleChat({
        url: normalizeOpenAIChatUrl(connection.baseUrl),
        apiKey,
        model: connection.modelId,
        systemPrompt: 'Reply with OK.',
        messages: [{ role: 'user', content: 'Ping' }],
      });
      res.json({
        ok: true,
        message: `Connected to ${connection.name} (${text.slice(0, 60) || 'Ready'}).`,
      });
    } catch (err) {
      const formatted = formatProviderError(err, 'Custom AI Endpoint');
      res.status(formatted.status).json({ ok: false, message: formatted.message });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const {
        modelId = 'gemini-4-hydrogen',
        messages = [],
        activePluginIds = [],
        customPlugins = [],
        mcpServers = BUILTIN_MCP_SERVERS,
        activeMcpServerIds = [],
        robloxChannelId,
        customConnections = [],
        mode = 'smart',
        styleId = 'style_default',
        customStyles = [],
        memories = [],
      } = req.body as {
        modelId?: string;
        messages?: IncomingChatMessage[];
        activePluginIds?: string[];
        customPlugins?: PluginDefinition[];
        mcpServers?: McpServerConfig[];
        activeMcpServerIds?: string[];
        robloxChannelId?: string;
        customConnections?: CustomAiConnection[];
        mode?: IntelligenceMode;
        styleId?: string;
        customStyles?: StylePreset[];
        memories?: UserMemory[];
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Messages array must not be empty.' });
        return;
      }

      const customConn = modelId.startsWith('custom:')
        ? (Array.isArray(customConnections) ? customConnections : []).find(
            (c) => `custom:${c.id}` === modelId,
          )
        : undefined;

      const modelSpec = customConn ? undefined : getModelById(modelId);
      if (!customConn && (!modelSpec || !modelSpec.modalities.includes('chat'))) {
        res.status(400).json({ error: `Unsupported chat model: ${modelId}` });
        return;
      }

      const allPlugins = [...BUILTIN_PLUGINS, ...(Array.isArray(customPlugins) ? customPlugins : [])];
      const allMcpServers = Array.isArray(mcpServers) && mcpServers.length > 0 ? mcpServers : BUILTIN_MCP_SERVERS;
      const activeMcpServers = allMcpServers.filter((s) =>
        Array.isArray(activeMcpServerIds) && activeMcpServerIds.includes(s.id),
      );
      const hasRobloxMcp = activeMcpServers.some(
        (s) => s.transport === 'builtin-roblox' || s.id === 'mcp_roblox_studio',
      );
      const robloxSummary = hasRobloxMcp
        ? buildRobloxExplorerSummary(getRobloxSessionState(robloxChannelId))
        : '';

      const allStyles = [...BUILTIN_STYLES, ...(Array.isArray(customStyles) ? customStyles : [])];
      const selectedStyle = allStyles.find((s) => s.id === styleId);
      const modeAndStylePrompt = buildModeAndStylePrompt(mode, selectedStyle);
      const memoryPrompt = Array.isArray(memories) ? buildMemoryPrompt(memories) : '';
      const pluginPrompt = buildPluginSystemInstructions(allPlugins, activePluginIds);
      const mcpPrompt = buildMcpPromptInstructions(allMcpServers, activeMcpServerIds);
      const systemPrompt = [
        'You are SurgeAI, a precision multi-modal engineering and creative assistant. Use clean Markdown formatting. Write mathematical expressions in clean readable Unicode or inline code (e.g., `P × (1 + r)^t`) rather than raw LaTeX $$ delimiters.',
        modeAndStylePrompt,
        memoryPrompt,
        pluginPrompt,
        mcpPrompt,
        robloxSummary,
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await routeProviderText({
        provider: customConn ? 'custom' : modelSpec!.provider,
        model: customConn ? customConn.modelId : modelSpec!.id,
        systemPrompt,
        messages,
        activePluginIds,
        activeMcpServers,
        robloxChannelId,
        customConnection: customConn,
        mode,
      });

      res.json({
        content: result.text,
        modelId: customConn ? `custom:${customConn.id}` : modelSpec!.id,
        provider: customConn ? 'custom' : modelSpec!.provider,
        mode,
        styleName: selectedStyle?.name,
        pluginCalls: result.pluginCalls,
        sources: result.sources,
        ...(hasRobloxMcp ? { robloxState: getRobloxSessionState(robloxChannelId) } : {}),
      });
    } catch (err) {
      const reqModelId = String((req.body as { modelId?: string })?.modelId ?? '');
      const modelSpec = getModelById(reqModelId);
      const providerName = reqModelId.startsWith('custom:')
        ? 'Connected AI'
        : getProviderMeta(modelSpec?.provider ?? 'gemini')?.name ?? 'AI Provider';
      const formatted = formatProviderError(err, providerName);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/apps/generate', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        modelId = 'gemini-4-hydrogen',
        customConnections = [],
        existingHtml,
        mode = 'build',
        styleId = 'style_ocean_glass',
        customStyles = [],
        memories = [],
      } = req.body as {
        prompt?: string;
        modelId?: string;
        customConnections?: CustomAiConnection[];
        existingHtml?: string;
        mode?: IntelligenceMode;
        styleId?: string;
        customStyles?: StylePreset[];
        memories?: UserMemory[];
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'App prompt is required.' });
        return;
      }

      const customConn = modelId.startsWith('custom:')
        ? (Array.isArray(customConnections) ? customConnections : []).find(
            (c) => `custom:${c.id}` === modelId,
          )
        : undefined;

      const modelSpec = customConn ? undefined : getModelById(modelId);
      if (!customConn && (!modelSpec || !modelSpec.modalities.includes('apps'))) {
        res.status(400).json({ error: `Unsupported app builder model: ${modelId}` });
        return;
      }

      const allStyles = [...BUILTIN_STYLES, ...(Array.isArray(customStyles) ? customStyles : [])];
      const selectedStyle = allStyles.find((s) => s.id === styleId);
      const modeAndStylePrompt = buildModeAndStylePrompt(mode, selectedStyle);
      const memoryPrompt = Array.isArray(memories) ? buildMemoryPrompt(memories) : '';

      const systemPrompt = [
        'You are SurgeAI App Studio. Generate a complete, production-quality, self-contained interactive single-file HTML5 web application.',
        modeAndStylePrompt,
        memoryPrompt,
        'Requirements:',
        '- Output ONE fenced ```html code block containing a full <!doctype html> document with embedded <style> and <script>.',
        '- Set a clean, descriptive <title> inside <head>.',
        '- Do NOT depend on external CDN scripts that require network access; write crisp modern CSS and clean vanilla JavaScript.',
        '- Ensure strong color contrast, responsive layout, real working interactive controls, and zero placeholder alerts.',
        '- Before the ```html block, write 1 short sentence summarizing what you built.',
      ]
        .filter(Boolean)
        .join('\n');

      const userPrompt = existingHtml
        ? `Update this existing HTML application according to the user's request.\n\nUser request: ${prompt.trim()}\n\nCurrent HTML:\n\`\`\`html\n${existingHtml}\n\`\`\``
        : `Build an interactive web application for: ${prompt.trim()}`;

      const result = await routeProviderText({
        provider: customConn ? 'custom' : modelSpec!.provider,
        model: customConn ? customConn.modelId : modelSpec!.id,
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        activePluginIds: [],
        customConnection: customConn,
        mode,
      });

      const extracted = extractHtmlDocument(result.text);
      res.json({
        ...extracted,
        modelId: customConn ? `custom:${customConn.id}` : modelSpec!.id,
      });
    } catch (err) {
      const reqModelId = String((req.body as { modelId?: string })?.modelId ?? '');
      const modelSpec = getModelById(reqModelId);
      const providerName = reqModelId.startsWith('custom:')
        ? 'Connected AI'
        : getProviderMeta(modelSpec?.provider ?? 'gemini')?.name ?? 'AI Provider';
      const formatted = formatProviderError(err, providerName);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/media/image', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        modelId = 'gemini-3.1-flash-lite-image',
        aspectRatio = '1:1',
        resolution = '1K',
      } = req.body as {
        prompt?: string;
        modelId?: string;
        aspectRatio?: '1:1' | '16:9' | '4:3' | '9:16';
        resolution?: '1K' | '2K';
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Image prompt is required.' });
        return;
      }

      const modelSpec = getModelById(modelId);
      if (!modelSpec || !modelSpec.modalities.includes('image')) {
        res.status(400).json({ error: `Unsupported image model: ${modelId}` });
        return;
      }

      if (modelSpec.provider === 'openai') {
        const apiKey = getEnvKey('OPENAI_API_KEY');
        if (!apiKey) {
          throw new ApiHttpError(
            400,
            'OPENAI_API_KEY is not configured. Add it in Settings > Secrets or choose a Gemini image model.',
          );
        }
        const sizeMap: Record<string, string> = {
          '1:1': '1024x1024',
          '16:9': '1792x1024',
          '4:3': '1024x1024',
          '9:16': '1024x1792',
        };
        const resp = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelSpec.id,
            prompt: prompt.trim(),
            size: sizeMap[aspectRatio] ?? '1024x1024',
            response_format: 'b64_json',
          }),
          signal: AbortSignal.timeout(90_000),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          data?: Array<{ b64_json?: string; url?: string }>;
          error?: { message?: string };
        };
        if (!resp.ok) {
          throw new ApiHttpError(resp.status, data.error?.message || 'OpenAI image generation failed.');
        }
        const b64 = data.data?.[0]?.b64_json;
        const imageUrl = b64 ? `data:image/png;base64,${b64}` : data.data?.[0]?.url;
        if (!imageUrl) {
          throw new ApiHttpError(500, 'OpenAI did not return an image.');
        }
        res.json({ imageUrl, modelId: modelSpec.id, aspectRatio, resolution });
        return;
      }

      const ai = getGeminiClient();
      const imageConfig: Record<string, string> = { aspectRatio };
      if (modelSpec.id === 'gemini-nano-banana-3') {
        imageConfig.imageSize = resolution === '2K' ? '2K' : '1K';
      }

      const response = await ai.models.generateContent({
        model: modelSpec.id,
        contents: { parts: [{ text: prompt.trim() }] },
        config: { imageConfig },
      });

      let imageUrl = '';
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!imageUrl) {
        throw new ApiHttpError(500, 'Model completed without returning image bytes.');
      }

      res.json({ imageUrl, modelId: modelSpec.id, aspectRatio, resolution });
    } catch (err) {
      const formatted = formatProviderError(err, 'Image Studio');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/media/video', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        aspectRatio = '16:9',
        duration = '5s',
        resolution = '720p',
      } = req.body as {
        prompt?: string;
        aspectRatio?: '16:9' | '9:16';
        duration?: string;
        resolution?: '360p' | '720p' | '1080p';
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Video prompt is required.' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: prompt.trim(),
          background: false,
          store: true,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration,
            resolution,
          },
        },
        { timeout: 300_000 },
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data && !videoPart?.uri) {
        throw new ApiHttpError(500, 'Video generation completed without output video data.');
      }

      const videoUrl = videoPart.data
        ? `data:${videoPart.mime_type || 'video/mp4'};base64,${videoPart.data}`
        : String(videoPart.uri);

      res.json({
        videoUrl,
        interactionId: interaction.id,
        modelId: 'gemini-omni-1.2-flash',
        aspectRatio,
        duration,
        resolution,
      });
    } catch (err) {
      const formatted = formatProviderError(err, 'Video Studio (Gemini Omni)');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Roblox Studio <-> SurgeAI RuStudio-Compatible Bridge Routes
  app.get('/api/roblox/state', (req: Request, res: Response) => {
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : undefined;
    res.json(getRobloxSessionState(channelId));
  });

  app.post('/api/roblox/heartbeat', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      channelId?: string;
      studioName?: string;
      placeName?: string;
      placeId?: string;
      explorer?: RobloxExplorerNode[];
      outputLogs?: string[];
    };
    const state = recordRobloxHeartbeat(body);
    res.json(state);
  });

  app.get('/api/roblox/commands', (req: Request, res: Response) => {
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : undefined;
    const commands = getQueuedRobloxCommands(channelId);
    res.json({ commands });
  });

  app.post('/api/roblox/result', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      channelId?: string;
      commandId?: string;
      status?: 'applied' | 'error';
      resultMessage?: string;
    };
    if (!body.commandId) {
      res.status(400).json({ error: 'commandId is required.' });
      return;
    }
    const state = reportRobloxCommandResult({
      channelId: body.channelId,
      commandId: body.commandId,
      status: body.status === 'error' ? 'error' : 'applied',
      resultMessage: body.resultMessage,
    });
    res.json(state);
  });

  app.post('/api/roblox/enqueue', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      channelId?: string;
      action?: RobloxCommandAction;
      title?: string;
      payload?: RobloxStudioCommand['payload'];
    };
    const action: RobloxCommandAction =
      body.action === 'create_instance' || body.action === 'run_luau'
        ? body.action
        : 'create_script';
    const result = enqueueRobloxCommand({
      channelId: body.channelId,
      action,
      title: body.title || action,
      payload: body.payload ?? {},
    });
    res.json(result);
  });

  app.post('/api/roblox/disconnect', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { channelId?: string };
    const state = disconnectRobloxSession(body.channelId);
    res.json(state);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SurgeAI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SurgeAI server:', err);
  process.exit(1);
});
