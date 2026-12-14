import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Gamepad2,
  Globe,
  Hammer,
  Home,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  PlugZap,
  Plus,
  Server,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  ChatAttachment,
  ChatThread,
  IntelligenceMode,
  McpServerConfig,
  ModelSpec,
  PluginDefinition,
  ProviderStatus,
  StylePreset,
} from '../types/surge';
import {
  formatModelName,
  getModelById,
  getModelsForModality,
  getProviderMeta,
} from '../lib/models';
import { classifyAttachmentKind, formatFileSize } from '../lib/connections';
import { INTELLIGENCE_MODES, getModeSpec } from '../lib/modesAndStyles';
import { playClickSound, playModeSound, playSendSound } from '../lib/soundEffects';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ModelModePopover, type AllInOneTab } from './ModelModePopover';

interface ChatViewProps {
  thread: ChatThread;
  plugins: PluginDefinition[];
  mcpServers: McpServerConfig[];
  activeMcpServerIds: string[];
  onToggleMcpServer: (serverId: string) => void;
  styles: StylePreset[];
  providers: ProviderStatus[];
  customModels: ModelSpec[];
  favoriteModelIds: string[];
  onToggleFavoriteModel: (modelId: string) => void;
  onSelectModel: (modelId: string) => void;
  onChangeMode: (mode: IntelligenceMode) => void;
  onSelectStyle: (styleId: string) => void;
  onOpenStylesModal: () => void;
  onOpenMemoryModal: () => void;
  onOpenConnections: (tab?: 'mcp' | 'roblox' | 'ais' | 'files') => void;
  activeMemoryCount: number;
  onToggleThreadPlugin: (pluginId: string) => void;
  pendingAttachments: ChatAttachment[];
  onAddAttachments: (files: ChatAttachment[]) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  prefillPrompt?: string | null;
  onConsumePrefill?: () => void;
  onSendMessage: (text: string) => Promise<void>;
  isLoading: boolean;
  errorBanner: string | null;
  onDismissError: () => void;
  onOpenCodeInAppStudio: (htmlCode: string) => void;
  onNavigateProviders: () => void;
}

const MODE_ICONS: Record<IntelligenceMode, typeof Zap> = {
  fast: Zap,
  build: Hammer,
  smart: Brain,
  pro: Cpu,
  ultra: Sparkles,
};

interface StarterSuggestion {
  id: string;
  label: string;
  prompt: string;
  icon: typeof Home;
}

const INITIAL_SUGGESTIONS: StarterSuggestion[] = [
  {
    id: 'sug-plan',
    label: 'Make a simple decluttering plan',
    prompt: 'Make a simple 7-day decluttering plan for my home desk and workspace.',
    icon: Home,
  },
  {
    id: 'sug-teach',
    label: 'Teach me something new',
    prompt: 'Teach me something fascinating about quantum cryptography or zero-knowledge proofs in plain language.',
    icon: Lightbulb,
  },
  {
    id: 'sug-story',
    label: 'Write a story with me',
    prompt: 'Write the opening scene of a sci-fi mystery set on an orbital research station, then ask me what happens next.',
    icon: BookOpen,
  },
  {
    id: 'sug-js',
    label: 'Write runnable JavaScript snippet',
    prompt: 'Write a clean runnable JavaScript code block that calculates compound growth over 10 years and logs each year.',
    icon: Zap,
  },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ChatView({
  thread,
  plugins,
  mcpServers,
  activeMcpServerIds,
  onToggleMcpServer,
  styles,
  providers,
  customModels,
  favoriteModelIds,
  onToggleFavoriteModel,
  onSelectModel,
  onChangeMode,
  onSelectStyle,
  onOpenStylesModal,
  onOpenMemoryModal,
  onOpenConnections,
  activeMemoryCount,
  onToggleThreadPlugin,
  pendingAttachments,
  onAddAttachments,
  onRemoveAttachment,
  prefillPrompt,
  onConsumePrefill,
  onSendMessage,
  isLoading,
  errorBanner,
  onDismissError,
  onOpenCodeInAppStudio,
  onNavigateProviders,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [popoverTab, setPopoverTab] = useState<AllInOneTab>('hub');
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const composerAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const builtInChatModels = getModelsForModality('chat');
  const chatModels = [...customModels, ...builtInChatModels];
  const activeModel = chatModels.find((m) => m.id === thread.modelId) ?? getModelById(thread.modelId);
  const isCustomModel = activeModel?.provider === 'custom';
  const providerMeta = activeModel && !isCustomModel ? getProviderMeta(activeModel.provider) : undefined;
  const providerConfigured = isCustomModel
    ? true
    : providers.find((p) => p.id === activeModel?.provider)?.configured ?? false;
  const activeStyle = styles.find((s) => s.id === thread.styleId) ?? styles[0];
  const currentMode = thread.mode ?? 'smart';
  const modeSpec = getModeSpec(currentMode);
  const ActiveModeIcon = MODE_ICONS[currentMode];
  const webSearchEnabled = thread.activePluginIds.includes('web_search');

  const visibleSuggestions = INITIAL_SUGGESTIONS.filter(
    (s) => !dismissedSuggestions.includes(s.id),
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.messages.length, isLoading]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        composerAreaRef.current &&
        !composerAreaRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
        setPlusMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (prefillPrompt && prefillPrompt.trim()) {
      setInput(prefillPrompt);
      onConsumePrefill?.();
      window.setTimeout(() => textareaRef.current?.focus(), 40);
    }
  }, [prefillPrompt, onConsumePrefill]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleVoice = () => {
    playClickSound();
    setMicNote(null);

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote('Voice dictation is not available in this browser.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setMicNote('Unable to start microphone input.');
    }
  };

  const handleCopyMessage = async (id: string, content: string) => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleReadAloud = (id: string, content: string) => {
    playClickSound();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setMicNote('Speech synthesis is unavailable in this browser.');
      return;
    }
    if (speakingMessageId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      content.replace(/[`#*>-]/g, ' ').slice(0, 2500),
    );
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);
    setSpeakingMessageId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleExportThreadMarkdown = () => {
    playClickSound();
    const lines = [
      `# ${thread.title}`,
      `Exported from SurgeAI (${formatModelName(activeModel)})`,
      '',
      ...thread.messages.map((m) =>
        `## ${m.role === 'user' ? 'You' : formatModelName(m.modelId ? getModelById(m.modelId) : undefined)}\n\n${m.content}\n`,
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${thread.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'surgeai-chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyHelper = (prefix: string, followUpPrompt: string) => {
    playClickSound();
    setPlusMenuOpen(false);
    if (input.trim().length > 0) {
      setInput((prev) => `${prefix}\n\n${prev.trim()}`);
      textareaRef.current?.focus();
    } else if (thread.messages.length > 0) {
      void onSendMessage(followUpPrompt);
    } else {
      setInput(prefix + ' ');
      textareaRef.current?.focus();
    }
  };

  const processIncomingFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setMicNote(null);

    const maxFileBytes = 4 * 1024 * 1024;
    const filesToRead = Array.from(fileList).slice(0, 6);
    const parsed: ChatAttachment[] = [];

    for (const file of filesToRead) {
      if (file.size > maxFileBytes) {
        setMicNote(`"${file.name}" exceeds the 4 MB attachment limit.`);
        continue;
      }
      const kind = classifyAttachmentKind(file.name, file.type);
      const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      if (kind === 'text') {
        const textContent = await file.text();
        parsed.push({
          id,
          name: file.name,
          mimeType: file.type || 'text/plain',
          sizeBytes: file.size,
          kind,
          textContent,
        });
      } else {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
        parsed.push({
          id,
          name: file.name,
          mimeType: file.type || (kind === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
          sizeBytes: file.size,
          kind,
          dataBase64: base64 || undefined,
          previewUrl: kind === 'image' && dataUrl ? dataUrl : undefined,
        });
      }
    }

    if (parsed.length > 0) {
      onAddAttachments(parsed);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && pendingAttachments.length === 0) || isLoading) return;
    playSendSound();
    setPopoverOpen(false);
    setPlusMenuOpen(false);
    setInput('');
    await onSendMessage(trimmed || 'Analyze the attached file(s).');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e);
    }
  };

  const openUnifiedHub = (tab: AllInOneTab) => {
    playClickSound();
    setPlusMenuOpen(false);
    if (popoverOpen && popoverTab === tab) {
      setPopoverOpen(false);
    } else {
      setPopoverTab(tab);
      setPopoverOpen(true);
    }
  };

  const renderComposer = (compactHero = false) => (
    <div ref={composerAreaRef} className="relative mx-auto w-full max-w-3xl">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={(e) => {
          void processIncomingFiles(e.target.files);
          e.target.value = '';
        }}
        aria-label="Upload files to chat"
        className="hidden"
      />

      {/* Unified All-in-One Popover */}
      <ModelModePopover
        open={popoverOpen}
        onClose={() => setPopoverOpen(false)}
        models={chatModels}
        providers={providers}
        selectedModelId={thread.modelId}
        onSelectModel={onSelectModel}
        favoriteModelIds={favoriteModelIds}
        onToggleFavoriteModel={onToggleFavoriteModel}
        currentMode={currentMode}
        onChangeMode={onChangeMode}
        styles={styles}
        activeStyle={activeStyle}
        onSelectStyle={onSelectStyle}
        onOpenStylesModal={onOpenStylesModal}
        plugins={plugins}
        activePluginIds={thread.activePluginIds}
        onTogglePlugin={onToggleThreadPlugin}
        mcpServers={mcpServers}
        activeMcpServerIds={activeMcpServerIds}
        onToggleMcpServer={onToggleMcpServer}
        onOpenConnections={onOpenConnections}
        activeMemoryCount={activeMemoryCount}
        onOpenMemoryModal={onOpenMemoryModal}
        initialTab={popoverTab}
      />

      {/* Quick "+" Menu for Files, MCP, Custom AI, Helpers & Export */}
      {plusMenuOpen && (
        <div
          role="dialog"
          aria-label="Quick helpers and connect menu"
          className="absolute bottom-full left-0 z-40 mb-2.5 w-72 rounded-2xl border border-zinc-200 bg-white p-3 shadow-xl dark:border-zinc-800 dark:bg-[#141416]"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Files, Connect &amp; Helpers
            </span>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
              }}
              aria-label="Close quick helpers"
              className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                fileInputRef.current?.click();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <Paperclip className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>Attach Files (Code, Docs, Images)</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                onOpenConnections('files');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <FolderOpen className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>Browse Workspace Files</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                onOpenConnections('mcp');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <Server className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>Connect MCP Servers</span>
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeMcpServerIds.length} on
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                onOpenConnections('roblox');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <Gamepad2 className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>Roblox Studio Bridge</span>
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeMcpServerIds.includes('mcp_roblox_studio') ? 'MCP on' : 'Setup'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                onOpenConnections('ais');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <Link2 className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>Connect Any AI</span>
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {customModels.length} added
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPlusMenuOpen(false);
                onOpenMemoryModal();
              }}
              className="flex w-full items-center justify-between rounded-xl border-t border-zinc-100 px-3 py-2 pt-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span className="flex items-center gap-2">
                <Brain className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300" />
                <span>One Memory</span>
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeMemoryCount} active
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleApplyHelper(
                  'Summarize cleanly with key bullet points:',
                  'Summarize our conversation so far in 4 concise bullet points.',
                )
              }
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span>Summarize</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleApplyHelper(
                  'Explain step-by-step in simple terms:',
                  'Explain the previous response step-by-step with an intuitive example.',
                )
              }
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span>Explain Simply</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleApplyHelper(
                  'Review and fix bugs or edge cases in this code:',
                  'Review any code above and show the cleanest bug-free version.',
                )
              }
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <span>Review &amp; Fix Code</span>
            </button>

            {thread.messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  handleExportThreadMarkdown();
                }}
                className="flex w-full items-center gap-2 rounded-xl border-t border-zinc-100 px-3 py-2 pt-2.5 text-left text-xs font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Conversation (.md)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Neutral Composer Container with Drag-and-Drop & Uniform 36px Action Bar */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={() => setIsDraggingFiles(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
          void processIncomingFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border bg-white p-3.5 shadow-sm transition-colors dark:bg-[#141416] ${
          isDraggingFiles
            ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-200 dark:bg-zinc-900'
            : 'border-zinc-200 focus-within:border-zinc-400 dark:border-zinc-800 dark:focus-within:border-zinc-600'
        }`}
      >
        {pendingAttachments.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2 border-b border-zinc-100 pb-2.5 dark:border-zinc-800/80">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="h-6 w-6 rounded object-cover shrink-0"
                  />
                ) : att.kind === 'image' ? (
                  <ImageIcon className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                ) : (
                  <FileCode2 className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                )}
                <div className="min-w-0 max-w-[160px]">
                  <div className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                    {att.name}
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                    {formatFileSize(att.sizeBytes)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onRemoveAttachment(att.id);
                  }}
                  aria-label={`Remove attached file ${att.name}`}
                  className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Message ${formatModelName(activeModel)}...`}
          aria-label="Chat message prompt"
          rows={compactHero ? 3 : 2}
          className="max-h-40 w-full resize-none bg-transparent px-1 pb-2 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />

        {/* Uniform Bottom Action Bar */}
        <div className="flex items-center justify-between gap-1 sm:gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
          {/* Left: "+" Helpers, Attach Files & Web Search Toggle */}
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPopoverOpen(false);
                setPlusMenuOpen((o) => !o);
              }}
              aria-label="Open quick helpers, files and connect"
              aria-expanded={plusMenuOpen}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                plusMenuOpen
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Plus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                fileInputRef.current?.click();
              }}
              aria-label="Attach files to message"
              className={`inline-flex h-9 items-center justify-center gap-1 sm:gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                pendingAttachments.length > 0
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {pendingAttachments.length > 0 ? `Files (${pendingAttachments.length})` : 'Files'}
              </span>
              {pendingAttachments.length > 0 && (
                <span className="sm:hidden font-mono text-[11px]">{pendingAttachments.length}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onToggleThreadPlugin('web_search');
              }}
              aria-pressed={webSearchEnabled}
              aria-label="Toggle live web search"
              className={`inline-flex h-9 w-9 sm:w-auto items-center justify-center gap-1.5 rounded-xl border sm:px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                webSearchEnabled
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Web</span>
            </button>
          </div>

          {/* Right: Unified All-in-One Hub + Mic + Send */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openUnifiedHub('hub')}
              aria-expanded={popoverOpen}
              aria-label={`Select mode, model, style, or tools (currently ${modeSpec.label}, ${formatModelName(activeModel)})`}
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                popoverOpen
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <ActiveModeIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{modeSpec.label}</span>
              <span className="hidden sm:inline font-normal opacity-65 max-w-[140px] truncate">
                · {activeModel?.label ?? 'Gemini 4'}
              </span>
              <ChevronUp
                className={`h-3.5 w-3.5 transition-transform ${
                  popoverOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={handleToggleVoice}
              aria-label={isListening ? 'Stop voice dictation' : 'Voice dictation'}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                isListening
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <button
              type="submit"
              disabled={(!input.trim() && pendingAttachments.length === 0) || isLoading}
              aria-label="Send chat message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </form>

      {micNote && (
        <div className="mt-2 px-2 text-xs text-zinc-500 dark:text-zinc-400">{micNote}</div>
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col bg-[#FAFAFA] dark:bg-[#09090B]">
      {/* Provider Notice if Key Not Configured */}
      {!providerConfigured && providerMeta && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-100/80 px-4 py-2 text-xs text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 lg:px-8">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-400" />
            <span>
              {providerMeta.name} uses{' '}
              <code className="font-mono font-semibold">{providerMeta.envVar}</code>. Add it in
              Settings &gt; Secrets or pick any ready Gemini model.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onNavigateProviders();
            }}
            className="font-semibold underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
          >
            API Keys &amp; Models
          </button>
        </div>
      )}

      {/* Balanced Centered Empty New Chat Layout */}
      {thread.messages.length === 0 ? (
        <div className="flex flex-1 flex-col overflow-y-auto px-4 py-6 sm:py-10 lg:px-8">
          <div className="my-auto mx-auto w-full max-w-3xl space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
                <img
                  src="/assets/aistudio/Neon_AI_Chatbot_S_Emblem_aca901e5.png"
                  alt="SurgeAI emblem"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                  What can I help with?
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {formatModelName(activeModel)} · {modeSpec.label} Mode · {chatModels.length} AI models · {activeMcpServerIds.length} MCP active
                </p>
              </div>
            </div>

            {/* Clean Neutral Mode Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Intelligence mode"
                className="grid w-full grid-cols-5 items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900 sm:inline-flex sm:w-auto"
              >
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
                      className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap sm:gap-1.5 sm:px-3 sm:text-xs ${
                        active
                          ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      <Icon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onOpenConnections('mcp');
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <PlugZap className="h-3.5 w-3.5 text-zinc-500" />
                <span>Connect MCP &amp; AIs</span>
              </button>
            </div>

            {renderComposer(true)}

            {errorBanner && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onDismissError();
                  }}
                  className="text-xs font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Clean 2-Column Starter Cards */}
            {visibleSuggestions.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {visibleSuggestions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#141416] dark:hover:border-zinc-600"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playSendSound();
                          void onSendMessage(item.prompt);
                        }}
                        className="flex flex-1 items-center gap-3 text-left text-xs sm:text-sm font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white min-w-0"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                        <span className="truncate">{item.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setDismissedSuggestions((prev) => [...prev, item.id]);
                        }}
                        aria-label={`Dismiss suggestion: ${item.label}`}
                        className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Compact Active Conversation Context Strip */}
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/80 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#09090B]/80 dark:text-zinc-400 lg:px-8">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                {thread.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{formatModelName(activeModel)}</span>
            </div>
            <button
              type="button"
              onClick={handleExportThreadMarkdown}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 hover:underline dark:text-zinc-300 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>

          {/* Active Conversation Messages Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-5 lg:px-8">
            <div className="mx-auto max-w-3xl space-y-5">
              {thread.messages.map((msg) => {
                const msgModel = msg.modelId
                  ? chatModels.find((m) => m.id === msg.modelId) ?? getModelById(msg.modelId)
                  : undefined;
                const isUser = msg.role === 'user';
                const isCopied = copiedMessageId === msg.id;
                const isSpeaking = speakingMessageId === msg.id;
                return (
                  <article
                    key={msg.id}
                    className={`flex flex-col gap-1.5 ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="flex items-center gap-2 px-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {isUser ? 'You' : formatModelName(msgModel)}
                      </span>
                      {!isUser && msg.mode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize font-medium text-zinc-600 dark:text-zinc-300">
                            {msg.mode}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <time className="font-mono tabular-nums">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>

                    {isUser ? (
                      <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl bg-zinc-900 px-4 py-3 text-sm leading-relaxed text-white dark:bg-zinc-100 dark:text-zinc-950 space-y-2">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.attachments.map((att) => (
                              <span
                                key={att.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] dark:border-zinc-900/20 dark:bg-zinc-900/10"
                              >
                                <Paperclip className="h-3 w-3 shrink-0" />
                                <span className="max-w-[160px] truncate">{att.name}</span>
                                <span className="opacity-70 font-mono text-[10px]">
                                  {formatFileSize(att.sizeBytes)}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                        <div>{msg.content}</div>
                      </div>
                    ) : (
                      <div className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-4 sm:px-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416]">
                        {msg.pluginCalls && msg.pluginCalls.length > 0 && (
                          <div className="mb-3 space-y-1.5 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                            {msg.pluginCalls.map((call, idx) => (
                              <div
                                key={`${call.pluginId}-${idx}`}
                                className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300"
                              >
                                <Wrench className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {call.pluginName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <code className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                  {call.input}
                                </code>
                                <span aria-hidden="true">→</span>
                                <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                                  {call.output}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <MarkdownRenderer
                          content={msg.content}
                          onOpenCodeInAppStudio={onOpenCodeInAppStudio}
                        />

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                            <div className="mb-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                              Sources
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                              {msg.sources.map((src, i) => (
                                <a
                                  key={`${src.uri}-${i}`}
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-zinc-700 underline underline-offset-2 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
                                >
                                  <span className="max-w-[240px] truncate">{src.title}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-end gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            {isCopied ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{isCopied ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReadAloud(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            {isSpeaking ? (
                              <VolumeX className="h-3 w-3 text-zinc-900 dark:text-zinc-100" />
                            ) : (
                              <Volume2 className="h-3 w-3" />
                            )}
                            <span>{isSpeaking ? 'Stop Reading' : 'Read Aloud'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}

              {isLoading && (
                <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-200">
                  <Loader2 className="h-4 w-4 animate-spin text-zinc-600 dark:text-zinc-300" />
                  <span>
                    Running {modeSpec.label} mode with {formatModelName(activeModel)}...
                  </span>
                </div>
              )}

              {errorBanner && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorBanner}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onDismissError();
                    }}
                    className="text-xs font-semibold underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Breathable Bottom Composer Dock */}
          <div className="px-4 pt-2 pb-4 lg:px-8">
            {renderComposer(false)}
          </div>
        </>
      )}
    </div>
  );
}
