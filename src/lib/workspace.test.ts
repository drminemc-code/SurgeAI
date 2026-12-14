import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_MODELS,
  PROVIDERS,
  filterAndSortModels,
  formatModelName,
  getModelById,
  getModelsForModality,
  getProviderMeta,
} from './models';
import {
  BUILTIN_PLUGINS,
  buildPluginSystemInstructions,
  evaluateSafeMathExpression,
  validateCustomPluginInput,
  validateJsonPayload,
} from './plugins';
import {
  createThreadTitle,
  extractHtmlDocument,
  filterThreadsByQuery,
} from './appExtractor';
import {
  BUILTIN_STYLES,
  INTELLIGENCE_MODES,
  buildMemoryPrompt,
  buildModeAndStylePrompt,
  getModeSpec,
  validateCustomStyleInput,
  validateMemoryInput,
} from './modesAndStyles';

test('model catalog covers 10 providers, 30+ models, search, and favorite sorting', () => {
  const providerIds = new Set(PROVIDERS.map((p) => p.id));
  for (const id of [
    'gemini',
    'anthropic',
    'openai',
    'xai',
    'deepseek',
    'mistral',
    'perplexity',
    'groq',
    'openrouter',
    'cohere',
  ] as const) {
    assert.ok(providerIds.has(id), `Missing provider ${id}`);
  }

  assert.ok(AI_MODELS.length >= 30);
  assert.ok(getModelsForModality('chat').length >= 28);
  assert.ok(getModelsForModality('image').some((m) => m.id === 'gemini-3.1-flash-lite-image'));
  assert.ok(getModelsForModality('video').some((m) => m.id === 'gemini-omni-1.2-flash'));

  const hydrogen = getModelById('gemini-4-hydrogen');
  assert.equal(hydrogen?.provider, 'gemini');
  assert.equal(formatModelName(hydrogen), 'Gemini 4 · Hydrogen');
  assert.equal(getProviderMeta('anthropic')?.envVar, 'ANTHROPIC_API_KEY');
  assert.ok(AI_MODELS.every((m) => m.label.length > 0));

  const sorted = filterAndSortModels(AI_MODELS, 'haiku', ['claude-3-5-haiku-latest']);
  assert.equal(sorted.length, 1);
  assert.equal(sorted[0].id, 'claude-3-5-haiku-latest');

  const starredFirst = filterAndSortModels(AI_MODELS, '', ['deepseek-reasoner']);
  assert.equal(starredFirst[0].id, 'deepseek-reasoner');
});

test('safe math evaluator handles arithmetic, precedence, parentheses, and rejects invalid expressions', () => {
  assert.equal(evaluateSafeMathExpression('2 + 3 * 4').value, 14);
  assert.equal(evaluateSafeMathExpression('(2 + 3) * 4').value, 20);
  assert.equal(evaluateSafeMathExpression('2 ^ 5 - 10').value, 22);
  assert.equal(evaluateSafeMathExpression('1,000 * 1.5').value, 1500);

  const divZero = evaluateSafeMathExpression('10 / 0');
  assert.equal(divZero.ok, false);
  assert.match(divZero.error ?? '', /Division by zero/);

  const injection = evaluateSafeMathExpression('process.exit(1)');
  assert.equal(injection.ok, false);
});

test('JSON validator formats valid JSON and catches syntax errors', () => {
  const ok = validateJsonPayload('{"name":"SurgeAI","plugins":5}');
  assert.equal(ok.valid, true);
  assert.match(ok.summary, /Object\(2 keys\)/);
  assert.ok(ok.formatted?.includes('"name": "SurgeAI"'));

  const bad = validateJsonPayload('{bad json}');
  assert.equal(bad.valid, false);
});

test('custom plugin validation rejects incomplete submissions and builds system prompt', () => {
  const invalid = validateCustomPluginInput({
    name: 'A',
    description: 'short',
    instructions: 'too short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.description);
  assert.ok(invalid.errors.instructions);

  const valid = validateCustomPluginInput({
    name: 'SQL Reviewer',
    description: 'Reviews PostgreSQL queries for index usage.',
    instructions: 'Check all SELECT and JOIN clauses for missing indexes and N+1 queries.',
  });
  assert.equal(valid.valid, true);

  const prompt = buildPluginSystemInstructions(BUILTIN_PLUGINS, ['web_search', 'precision_math']);
  assert.match(prompt, /Web Search/);
  assert.match(prompt, /Precision Math/);
});

test('HTML app extractor parses fenced HTML documents and thread helpers format titles', () => {
  const raw = `Here is your interactive timer app:\n\`\`\`html\n<!doctype html><html><head><title>Pomodoro Pro</title></head><body><h1>Timer</h1></body></html>\n\`\`\``;
  const extracted = extractHtmlDocument(raw);
  assert.equal(extracted.title, 'Pomodoro Pro');
  assert.ok(extracted.html.startsWith('<!doctype html>'));
  assert.match(extracted.summary, /interactive timer app/i);

  assert.equal(createThreadTitle('   Build   a   calculator   '), 'Build a calculator');
  assert.equal(createThreadTitle('').length > 0, true);

  const threads = [
    { id: '1', title: 'React Dashboard' },
    { id: '2', title: 'SQL Migration' },
  ];
  assert.equal(filterThreadsByQuery(threads, 'react').length, 1);
  assert.equal(filterThreadsByQuery(threads, '').length, 2);
});

test('intelligence modes and custom style presets validate and build directives', () => {
  assert.deepEqual(
    INTELLIGENCE_MODES.map((m) => m.id),
    ['fast', 'build', 'smart', 'pro', 'ultra'],
  );
  assert.equal(getModeSpec('ultra').thinkingLevel, 'XHIGH');
  assert.equal(getModeSpec('fast').thinkingLevel, 'LOW');

  const invalidStyle = validateCustomStyleInput({
    name: 'X',
    description: 'tiny',
    promptDirective: 'short',
  });
  assert.equal(invalidStyle.valid, false);

  const validStyle = validateCustomStyleInput({
    name: 'Cyber Neon',
    description: 'Electric blue cards and monospace telemetry labels.',
    promptDirective: 'Use sharp blue borders, cyan accents, and monospace numbers.',
  });
  assert.equal(validStyle.valid, true);

  const directive = buildModeAndStylePrompt('ultra', BUILTIN_STYLES[1]);
  assert.match(directive, /Mode: ULTRA/);
  assert.match(directive, /Clean Daylight & Slate UI/);

  assert.ok(BUILTIN_STYLES.some((s) => s.id === 'style_clean_ui'));

  const badMem = validateMemoryInput({ title: 'A', content: 'hi' });
  assert.equal(badMem.valid, false);
  const okMem = validateMemoryInput({
    title: 'Preferred Stack',
    content: 'Use TypeScript, Tailwind CSS, and clean modular architecture.',
  });
  assert.equal(okMem.valid, true);

  const memPrompt = buildMemoryPrompt([
    {
      id: 'm1',
      title: 'Preferred Stack',
      content: 'Use TypeScript and Tailwind CSS',
      category: 'preference',
      enabled: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'm2',
      title: 'Disabled Fact',
      content: 'Should not appear',
      category: 'fact',
      enabled: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ]);
  assert.match(memPrompt, /Preferred Stack/);
  assert.doesNotMatch(memPrompt, /Disabled Fact/);
});

import type { ChatThread } from '../types/surge';
import {
  duplicateThreadInList,
  ensureActiveThreadId,
  formatThreadForClipboard,
  renameThreadInList,
  setThreadArchivedInList,
  sortAndFilterThreads,
  togglePinThreadInList,
} from './threadActions';

test('thread actions handle pinning, renaming, duplicating, archiving, and clipboard formatting', () => {
  const sample: ChatThread[] = [
    {
      id: 't1',
      title: 'Alpha Thread',
      modelId: 'gemini-4-hydrogen',
      mode: 'smart',
      styleId: 'style_default',
      activePluginIds: [],
      messages: [
        { id: 'm1', role: 'user', content: 'Hello', createdAt: '2026-01-01T00:00:00Z' },
        { id: 'm2', role: 'assistant', content: 'Hi there!', createdAt: '2026-01-01T00:00:05Z' },
      ],
      updatedAt: '2026-01-01T00:00:05Z',
    },
    {
      id: 't2',
      title: 'Beta Thread',
      modelId: 'gpt-4.1',
      mode: 'fast',
      styleId: 'style_default',
      activePluginIds: [],
      messages: [],
      updatedAt: '2026-01-01T00:01:00Z',
    },
  ];

  // Pin Beta -> sorts ahead of Alpha
  const pinned = togglePinThreadInList(sample, 't2');
  assert.deepEqual(
    sortAndFilterThreads(pinned).map((t) => t.id),
    ['t2', 't1'],
  );

  // Rename validation
  assert.equal(renameThreadInList(pinned, 't1', '   ').ok, false);
  const renamed = renameThreadInList(pinned, 't1', '  Renamed Alpha  ');
  assert.equal(renamed.ok, true);
  assert.equal(renamed.threads[0].title, 'Renamed Alpha');

  // Duplicate
  const duped = duplicateThreadInList(renamed.threads, 't1', 't1-copy', '2026-01-02T00:00:00Z');
  assert.equal(duped.createdId, 't1-copy');
  assert.equal(duped.threads.length, 3);
  assert.equal(duped.threads[0].title, 'Renamed Alpha (Copy)');

  // Archive clears pin and moves to archivedOnly filter
  const archived = setThreadArchivedInList(duped.threads, 't2', true);
  assert.equal(sortAndFilterThreads(archived).some((t) => t.id === 't2'), false);
  assert.equal(sortAndFilterThreads(archived, { archivedOnly: true }).length, 1);
  assert.equal(ensureActiveThreadId(archived, 't2'), 't1-copy');

  // Clipboard formatting
  const clipText = formatThreadForClipboard(sample[0]);
  assert.match(clipText, /Alpha Thread/);
  assert.match(clipText, /You: Hello/);
  assert.match(clipText, /Assistant: Hi there!/);
});

import {
  BUILTIN_MCP_SERVERS,
  buildAttachmentPromptContext,
  buildMcpPromptInstructions,
  classifyAttachmentKind,
  customConnectionsToModels,
  formatFileSize,
  normalizeAnthropicMessagesUrl,
  normalizeOpenAIChatUrl,
  stripHeavyAttachmentPayloads,
  validateCustomAiInput,
  validateMcpServerInput,
} from './connections';

test('MCP server & custom AI validation, URL normalization, and attachment helpers work accurately', () => {
  const badMcp = validateMcpServerInput({
    name: 'X',
    url: 'ftp://invalid.local/mcp',
    authEnvVar: 'bad-env',
  });
  assert.equal(badMcp.valid, false);
  assert.ok(badMcp.errors.name);
  assert.ok(badMcp.errors.url);
  assert.ok(badMcp.errors.authEnvVar);

  const okMcp = validateMcpServerInput({
    name: 'GitHub MCP',
    url: 'https://api.githubcopilot.com/mcp/',
    authEnvVar: 'GITHUB_MCP_TOKEN',
  });
  assert.equal(okMcp.valid, true);

  const badAi = validateCustomAiInput({
    name: 'A',
    baseUrl: 'not-a-url',
    modelId: '',
  });
  assert.equal(badAi.valid, false);
  assert.ok(badAi.errors.name);
  assert.ok(badAi.errors.baseUrl);
  assert.ok(badAi.errors.modelId);

  const okAi = validateCustomAiInput({
    name: 'Local Ollama',
    baseUrl: 'http://localhost:11434/v1/',
    modelId: 'llama3.2',
  });
  assert.equal(okAi.valid, true);

  assert.equal(
    normalizeOpenAIChatUrl('http://localhost:11434/v1/'),
    'http://localhost:11434/v1/chat/completions',
  );
  assert.equal(
    normalizeOpenAIChatUrl('https://api.example.com/v1/chat/completions'),
    'https://api.example.com/v1/chat/completions',
  );
  assert.equal(
    normalizeAnthropicMessagesUrl('https://proxy.example.com/v1'),
    'https://proxy.example.com/v1/messages',
  );

  const converted = customConnectionsToModels([
    {
      id: 'conn1',
      name: 'Local Ollama',
      baseUrl: 'http://localhost:11434/v1',
      modelId: 'llama3.2',
      protocol: 'openai-compatible',
      contextWindow: '128K',
      description: 'Local Llama',
    },
  ]);
  assert.equal(converted[0].id, 'custom:conn1');
  assert.equal(converted[0].provider, 'custom');

  assert.equal(classifyAttachmentKind('schema.ts', ''), 'text');
  assert.equal(classifyAttachmentKind('photo.png', 'image/png'), 'image');
  assert.equal(classifyAttachmentKind('spec.pdf', 'application/pdf'), 'pdf');
  assert.equal(formatFileSize(1536), '1.5 KB');

  const promptCtx = buildAttachmentPromptContext([
    {
      id: 'att1',
      name: 'notes.md',
      mimeType: 'text/markdown',
      sizeBytes: 120,
      kind: 'text',
      textContent: '# Architecture\nKeep modules clean.',
      dataBase64: 'AAA',
    },
  ]);
  assert.match(promptCtx, /<attached_file name="notes.md"/);
  assert.match(promptCtx, /Keep modules clean/);

  const stripped = stripHeavyAttachmentPayloads([
    {
      id: 'att1',
      name: 'photo.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
      kind: 'image',
      dataBase64: 'HUGE_BASE64',
      previewUrl: 'data:image/png;base64,HUGE',
    },
  ]);
  assert.equal(stripped?.[0].dataBase64, undefined);
  assert.equal(stripped?.[0].previewUrl, undefined);

  const mcpPrompt = buildMcpPromptInstructions(BUILTIN_MCP_SERVERS, ['mcp_surge_workspace']);
  assert.match(mcpPrompt, /SurgeAI Workspace MCP/);
  assert.match(mcpPrompt, /list_workspace_files/);
});

import {
  DEFAULT_ROBLOX_CHANNEL_ID,
  DEMO_ROBLOX_HEARTBEAT,
  ROBLOX_HELPFUL_PRESETS,
  buildRobloxExplorerSummary,
  generateRobloxPluginLuau,
  validateRobloxChannelId,
} from './robloxBridge';
import {
  disconnectRobloxSession,
  enqueueRobloxCommand,
  getQueuedRobloxCommands,
  getRobloxSessionState,
  recordRobloxHeartbeat,
  reportRobloxCommandResult,
} from './robloxServerStore';

test('Roblox Studio / RuStudio bridge validates channels, generates Luau plugin, and manages command queue', () => {
  assert.equal(validateRobloxChannelId('').valid, false);
  assert.equal(validateRobloxChannelId('bad channel!').valid, false);
  assert.equal(validateRobloxChannelId(DEFAULT_ROBLOX_CHANNEL_ID).valid, true);

  assert.ok(ROBLOX_HELPFUL_PRESETS.length >= 6);
  const pluginCode = generateRobloxPluginLuau({
    bridgeOrigin: 'https://surge.example.com/',
    channelId: 'my_obby_1',
  });
  assert.match(pluginCode, /local BRIDGE_URL = "https:\/\/surge\.example\.com"/);
  assert.match(pluginCode, /local CHANNEL_ID = "my_obby_1"/);
  assert.match(pluginCode, /create_script/);
  assert.match(pluginCode, /ChangeHistoryService/);

  assert.ok(BUILTIN_MCP_SERVERS.some((s) => s.id === 'mcp_roblox_studio'));

  const ch = 'test_rbx_channel_1';
  const connected = recordRobloxHeartbeat({
    channelId: ch,
    ...DEMO_ROBLOX_HEARTBEAT,
  });
  assert.equal(connected.connected, true);
  assert.equal(connected.explorer.length, DEMO_ROBLOX_HEARTBEAT.explorer.length);

  const summary = buildRobloxExplorerSummary(connected);
  assert.match(summary, /Skyline Obby & Tycoon\.rbxl/);
  assert.match(summary, /ServerScriptService\.GameLoop/);

  const queued = enqueueRobloxCommand({
    channelId: ch,
    action: 'create_script',
    title: 'Script: LeaderstatsDataStore',
    payload: {
      name: 'LeaderstatsDataStore',
      scriptType: 'Script',
      parentPath: 'ServerScriptService',
      source: 'print("ok")',
    },
  });
  assert.equal(queued.command.status, 'queued');
  assert.equal(getQueuedRobloxCommands(ch).length, 1);

  const afterReport = reportRobloxCommandResult({
    channelId: ch,
    commandId: queued.command.id,
    status: 'applied',
    resultMessage: 'Created Script',
  });
  assert.equal(getQueuedRobloxCommands(ch).length, 0);
  assert.equal(afterReport.commands[0].status, 'applied');

  const disconnected = disconnectRobloxSession(ch);
  assert.equal(disconnected.connected, false);
  assert.equal(getRobloxSessionState(ch).connected, false);
});
