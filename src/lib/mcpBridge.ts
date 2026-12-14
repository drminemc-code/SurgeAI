import fs from 'node:fs';
import path from 'node:path';
import type { McpServerConfig, McpToolSpec } from '../types/surge.ts';
import { BUILTIN_MCP_SERVERS } from './connections.ts';
import { enqueueRobloxCommand, getRobloxSessionState } from './robloxServerStore.ts';

const ALLOWED_TOP_FILES = new Set(['package.json', 'index.html', 'tsconfig.json', 'vite.config.ts']);
const ALLOWED_ROOT_DIRS = ['src', 'public'];

function resolveSafeWorkspacePath(workspaceRoot: string, requestedPath: string): string | null {
  const cleaned = requestedPath.replace(/^\/+/, '').trim();
  if (!cleaned || cleaned.includes('\0') || cleaned.includes('..')) {
    return null;
  }

  const normalized = path.posix.normalize(cleaned);
  if (normalized.startsWith('..') || path.isAbsolute(normalized)) {
    return null;
  }

  const isTopAllowed = ALLOWED_TOP_FILES.has(normalized);
  const isDirAllowed = ALLOWED_ROOT_DIRS.some(
    (dir) => normalized === dir || normalized.startsWith(`${dir}/`),
  );
  if (!isTopAllowed && !isDirAllowed) {
    return null;
  }

  const fullPath = path.resolve(workspaceRoot, normalized);
  if (!fullPath.startsWith(path.resolve(workspaceRoot))) {
    return null;
  }
  return fullPath;
}

export function listWorkspaceProjectFiles(
  workspaceRoot: string,
  subDir = '',
  maxFiles = 120,
): string[] {
  const results: string[] = [];

  function walk(absDir: string, relPrefix: string) {
    if (results.length >= maxFiles || !fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(path.join(absDir, entry.name), rel);
      } else {
        results.push(rel);
      }
    }
  }

  const target = subDir.trim().replace(/^\/+/, '');
  if (target) {
    const resolved = resolveSafeWorkspacePath(workspaceRoot, target);
    if (resolved && fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      walk(resolved, target);
    }
    return results;
  }

  for (const dir of ALLOWED_ROOT_DIRS) {
    walk(path.join(workspaceRoot, dir), dir);
  }
  for (const file of ALLOWED_TOP_FILES) {
    if (fs.existsSync(path.join(workspaceRoot, file))) {
      results.push(file);
    }
  }
  return results;
}

export function readWorkspaceProjectFile(
  workspaceRoot: string,
  filePath: string,
): { ok: boolean; path?: string; content?: string; truncated?: boolean; error?: string } {
  const resolved = resolveSafeWorkspacePath(workspaceRoot, filePath);
  if (!resolved || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return {
      ok: false,
      error: `File not accessible or outside allowed workspace paths (src/, public/, package.json, index.html): ${filePath}`,
    };
  }
  const raw = fs.readFileSync(resolved, 'utf8');
  const maxChars = 16_000;
  const truncated = raw.length > maxChars;
  return {
    ok: true,
    path: filePath.replace(/^\/+/, ''),
    content: truncated ? `${raw.slice(0, maxChars)}\n\n[...truncated...]` : raw,
    truncated,
  };
}

function searchWorkspaceFiles(workspaceRoot: string, query: string): Array<{ file: string; line: number; text: string }> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const files = listWorkspaceProjectFiles(workspaceRoot, 'src', 100);
  const matches: Array<{ file: string; line: number; text: string }> = [];

  for (const file of files) {
    if (matches.length >= 25) break;
    const abs = resolveSafeWorkspacePath(workspaceRoot, file);
    if (!abs) continue;
    const content = fs.readFileSync(abs, 'utf8');
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(q)) {
        matches.push({ file, line: i + 1, text: lines[i].trim().slice(0, 140) });
        if (matches.length >= 25) break;
      }
    }
  }
  return matches;
}

function isBlockedPrivateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return true;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.internal')
    ) {
      return true;
    }
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export async function runBuiltinWorkspaceMcpTool(
  workspaceRoot: string,
  toolName: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; output: string }> {
  if (toolName === 'list_workspace_files') {
    const directory = typeof args.directory === 'string' ? args.directory : '';
    const files = listWorkspaceProjectFiles(workspaceRoot, directory);
    return {
      ok: true,
      output: JSON.stringify({ count: files.length, files }, null, 2),
    };
  }

  if (toolName === 'read_workspace_file') {
    const filePath = typeof args.filePath === 'string' ? args.filePath : '';
    const result = readWorkspaceProjectFile(workspaceRoot, filePath);
    return {
      ok: result.ok,
      output: result.ok ? result.content ?? '' : result.error ?? 'Unable to read file.',
    };
  }

  if (toolName === 'search_workspace_code') {
    const query = typeof args.query === 'string' ? args.query : '';
    const hits = searchWorkspaceFiles(workspaceRoot, query);
    return {
      ok: true,
      output: JSON.stringify({ query, matchCount: hits.length, matches: hits }, null, 2),
    };
  }

  if (toolName === 'fetch_public_url') {
    const url = typeof args.url === 'string' ? args.url.trim() : '';
    if (!url || isBlockedPrivateUrl(url)) {
      return { ok: false, output: 'URL must be a public http:// or https:// address.' };
    }
    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'SurgeAI-MCP/1.0' },
        signal: AbortSignal.timeout(12_000),
      });
      const text = await resp.text();
      const stripped = text
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 8_000);
      return {
        ok: resp.ok,
        output: stripped || `HTTP ${resp.status} (empty text body)`,
      };
    } catch (err) {
      return {
        ok: false,
        output: err instanceof Error ? err.message : 'Failed to fetch URL.',
      };
    }
  }

  return { ok: false, output: `Unknown workspace MCP tool: ${toolName}` };
}

export function runBuiltinRobloxMcpTool(
  channelId: string | undefined,
  toolName: string,
  args: Record<string, unknown>,
): { ok: boolean; output: string } {
  if (toolName === 'roblox_get_studio_state') {
    const state = getRobloxSessionState(channelId);
    return {
      ok: true,
      output: JSON.stringify(state, null, 2),
    };
  }

  if (toolName === 'roblox_create_script') {
    const name =
      typeof args.name === 'string' && args.name.trim()
        ? args.name.trim()
        : 'SurgeGeneratedScript';
    const rawType = typeof args.scriptType === 'string' ? args.scriptType.trim() : 'Script';
    const scriptType: 'Script' | 'LocalScript' | 'ModuleScript' =
      rawType === 'LocalScript' || rawType === 'ModuleScript' ? rawType : 'Script';
    const parentPath =
      typeof args.parentPath === 'string' && args.parentPath.trim()
        ? args.parentPath.trim()
        : 'ServerScriptService';
    const source =
      typeof args.source === 'string' && args.source.trim()
        ? args.source
        : '-- Generated by SurgeAI';

    const { command, state } = enqueueRobloxCommand({
      channelId,
      action: 'create_script',
      title: `${scriptType}: ${name}`,
      payload: {
        name,
        scriptType,
        parentPath,
        source,
      },
    });
    return {
      ok: true,
      output: JSON.stringify(
        {
          queued: true,
          commandId: command.id,
          channelId: state.channelId,
          studioConnected: state.connected,
          summary: `Queued ${scriptType} "${name}" into ${parentPath}`,
        },
        null,
        2,
      ),
    };
  }

  if (toolName === 'roblox_create_instance') {
    const className =
      typeof args.className === 'string' && args.className.trim()
        ? args.className.trim()
        : 'Part';
    const name =
      typeof args.name === 'string' && args.name.trim() ? args.name.trim() : className;
    const parentPath =
      typeof args.parentPath === 'string' && args.parentPath.trim()
        ? args.parentPath.trim()
        : 'Workspace';
    const properties =
      args.properties && typeof args.properties === 'object'
        ? (args.properties as Record<string, unknown>)
        : undefined;

    const { command, state } = enqueueRobloxCommand({
      channelId,
      action: 'create_instance',
      title: `${className}: ${name}`,
      payload: {
        className,
        name,
        parentPath,
        properties,
      },
    });
    return {
      ok: true,
      output: JSON.stringify(
        {
          queued: true,
          commandId: command.id,
          channelId: state.channelId,
          studioConnected: state.connected,
          summary: `Queued ${className} "${name}" inside ${parentPath}`,
        },
        null,
        2,
      ),
    };
  }

  if (toolName === 'roblox_run_luau') {
    const code = typeof args.code === 'string' ? args.code : '';
    if (!code.trim()) {
      return { ok: false, output: 'Luau code is required for roblox_run_luau.' };
    }
    const title =
      typeof args.title === 'string' && args.title.trim()
        ? args.title.trim()
        : 'Run Luau Snippet';
    const { command, state } = enqueueRobloxCommand({
      channelId,
      action: 'run_luau',
      title,
      payload: { code },
    });
    return {
      ok: true,
      output: JSON.stringify(
        {
          queued: true,
          commandId: command.id,
          channelId: state.channelId,
          studioConnected: state.connected,
          summary: `Queued Luau snippet "${title}"`,
        },
        null,
        2,
      ),
    };
  }

  return { ok: false, output: `Unknown Roblox Studio MCP tool: ${toolName}` };
}

interface JsonRpcPayload {
  result?: Record<string, unknown>;
  error?: { message?: string; code?: number };
}

async function postMcpJsonRpc(opts: {
  url: string;
  method: string;
  params?: Record<string, unknown>;
  id?: number;
  bearerToken?: string | null;
  sessionId?: string | null;
}): Promise<{ payload: JsonRpcPayload; sessionId: string | null; status: number }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (opts.bearerToken) {
    headers.Authorization = `Bearer ${opts.bearerToken}`;
  }
  if (opts.sessionId) {
    headers['mcp-session-id'] = opts.sessionId;
  }

  const body: Record<string, unknown> = {
    jsonrpc: '2.0',
    method: opts.method,
  };
  if (opts.id !== undefined) {
    body.id = opts.id;
  }
  if (opts.params !== undefined) {
    body.params = opts.params;
  }

  const resp = await fetch(opts.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });

  const nextSessionId = resp.headers.get('mcp-session-id') ?? opts.sessionId ?? null;
  const contentType = resp.headers.get('content-type') ?? '';
  const rawText = await resp.text();

  if (!resp.ok && !rawText.trim()) {
    throw new Error(`MCP server responded with HTTP ${resp.status}`);
  }

  if (contentType.includes('text/event-stream') || rawText.trimStart().startsWith('event:') || rawText.trimStart().startsWith('data:')) {
    const dataLines = rawText
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    for (let i = dataLines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(dataLines[i]) as JsonRpcPayload;
        if (parsed.result || parsed.error) {
          return { payload: parsed, sessionId: nextSessionId, status: resp.status };
        }
      } catch {
        // Skip non-JSON SSE keepalives
      }
    }
    throw new Error(`Unable to parse SSE response from MCP server (HTTP ${resp.status}).`);
  }

  try {
    const parsed = (rawText.trim() ? JSON.parse(rawText) : {}) as JsonRpcPayload;
    return { payload: parsed, sessionId: nextSessionId, status: resp.status };
  } catch {
    throw new Error(`MCP endpoint did not return JSON-RPC (HTTP ${resp.status}).`);
  }
}

export async function inspectMcpServer(opts: {
  server: McpServerConfig;
  workspaceRoot: string;
  resolveEnvKey: (envVar: string) => string | null;
  robloxChannelId?: string;
}): Promise<{ ok: boolean; tools: McpToolSpec[]; message: string }> {
  const { server, workspaceRoot, resolveEnvKey, robloxChannelId } = opts;

  if (server.transport === 'builtin-workspace' || server.id === 'mcp_surge_workspace') {
    const builtin = BUILTIN_MCP_SERVERS[0];
    const fileCount = listWorkspaceProjectFiles(workspaceRoot).length;
    return {
      ok: true,
      tools: builtin.tools,
      message: `Connected to ${builtin.name} (${builtin.tools.length} tools · ${fileCount} workspace files indexed).`,
    };
  }

  if (server.transport === 'builtin-roblox' || server.id === 'mcp_roblox_studio') {
    const builtin = BUILTIN_MCP_SERVERS[1];
    const state = getRobloxSessionState(robloxChannelId);
    return {
      ok: true,
      tools: builtin.tools,
      message: state.connected
        ? `Connected to "${state.placeName}" (${state.explorer.length} Explorer nodes · channel ${state.channelId}).`
        : `${builtin.tools.length} Studio tools ready · pair Roblox Studio on channel ${state.channelId}.`,
    };
  }

  let bearerToken: string | null = null;
  if (server.authEnvVar?.trim()) {
    bearerToken = resolveEnvKey(server.authEnvVar.trim());
    if (!bearerToken) {
      return {
        ok: false,
        tools: server.tools ?? [],
        message: `Secret "${server.authEnvVar}" is not configured in Settings > Secrets yet.`,
      };
    }
  }

  try {
    const init = await postMcpJsonRpc({
      url: server.url,
      method: 'initialize',
      id: 1,
      bearerToken,
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'SurgeAI', version: '1.0.0' },
      },
    });

    if (init.payload.error) {
      return {
        ok: false,
        tools: [],
        message: init.payload.error.message || 'MCP initialize rejected.',
      };
    }

    // Best-effort initialized notification
    await postMcpJsonRpc({
      url: server.url,
      method: 'notifications/initialized',
      bearerToken,
      sessionId: init.sessionId,
    }).catch(() => undefined);

    const listResp = await postMcpJsonRpc({
      url: server.url,
      method: 'tools/list',
      id: 2,
      bearerToken,
      sessionId: init.sessionId,
      params: {},
    });

    if (listResp.payload.error) {
      return {
        ok: false,
        tools: [],
        message: listResp.payload.error.message || 'MCP tools/list failed.',
      };
    }

    const rawTools = Array.isArray(listResp.payload.result?.tools)
      ? (listResp.payload.result?.tools as Array<{
          name?: string;
          description?: string;
          inputSchema?: Record<string, unknown>;
        }>)
      : [];

    const tools: McpToolSpec[] = rawTools
      .filter((t) => typeof t.name === 'string' && t.name.trim().length > 0)
      .map((t) => ({
        name: String(t.name),
        description: t.description,
        inputSchema: t.inputSchema,
      }));

    return {
      ok: true,
      tools,
      message:
        tools.length > 0
          ? `Connected · discovered ${tools.length} tool${tools.length === 1 ? '' : 's'}.`
          : 'Connected via MCP initialize, but server returned 0 tools.',
    };
  } catch (err) {
    return {
      ok: false,
      tools: server.tools ?? [],
      message: err instanceof Error ? err.message : 'Unable to reach MCP server.',
    };
  }
}

export async function callMcpServerTool(opts: {
  server: McpServerConfig;
  toolName: string;
  args: Record<string, unknown>;
  workspaceRoot: string;
  resolveEnvKey: (envVar: string) => string | null;
  robloxChannelId?: string;
}): Promise<{ ok: boolean; output: string }> {
  const { server, toolName, args, workspaceRoot, resolveEnvKey, robloxChannelId } = opts;

  if (server.transport === 'builtin-workspace' || server.id === 'mcp_surge_workspace') {
    return runBuiltinWorkspaceMcpTool(workspaceRoot, toolName, args);
  }

  if (server.transport === 'builtin-roblox' || server.id === 'mcp_roblox_studio') {
    return runBuiltinRobloxMcpTool(robloxChannelId, toolName, args);
  }

  let bearerToken: string | null = null;
  if (server.authEnvVar?.trim()) {
    bearerToken = resolveEnvKey(server.authEnvVar.trim());
    if (!bearerToken) {
      return {
        ok: false,
        output: `Missing secret ${server.authEnvVar} for ${server.name}.`,
      };
    }
  }

  try {
    const init = await postMcpJsonRpc({
      url: server.url,
      method: 'initialize',
      id: 1,
      bearerToken,
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'SurgeAI', version: '1.0.0' },
      },
    });

    const callResp = await postMcpJsonRpc({
      url: server.url,
      method: 'tools/call',
      id: 2,
      bearerToken,
      sessionId: init.sessionId,
      params: {
        name: toolName,
        arguments: args,
      },
    });

    if (callResp.payload.error) {
      return {
        ok: false,
        output: callResp.payload.error.message || 'MCP tool call failed.',
      };
    }

    const content = callResp.payload.result?.content;
    if (Array.isArray(content)) {
      const textParts = content
        .map((c) => {
          const item = c as { type?: string; text?: string };
          return item.text ?? JSON.stringify(item);
        })
        .join('\n');
      return { ok: true, output: textParts.slice(0, 12_000) || '(Empty MCP result)' };
    }

    return {
      ok: true,
      output: JSON.stringify(callResp.payload.result ?? {}).slice(0, 12_000),
    };
  } catch (err) {
    return {
      ok: false,
      output: err instanceof Error ? err.message : 'MCP tool invocation failed.',
    };
  }
}
