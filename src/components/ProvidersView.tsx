import {
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { ProviderId, ProviderStatus, WorkspaceView } from '../types/surge';
import { formatModelName } from '../lib/models';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface ProvidersViewProps {
  providers: ProviderStatus[];
  onRefreshProviders: () => void;
  onSelectModelAndNavigate: (modelId: string, view: WorkspaceView) => void;
  isRefreshing: boolean;
}

export function ProvidersView({
  providers,
  onRefreshProviders,
  onSelectModelAndNavigate,
  isRefreshing,
}: ProvidersViewProps) {
  const [copiedEnv, setCopiedEnv] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<ProviderId | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  const handleCopyEnv = async (envVar: string) => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(envVar);
      setCopiedEnv(envVar);
      setTimeout(() => setCopiedEnv(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTestProvider = async (providerId: ProviderId) => {
    playClickSound();
    setTestingId(providerId);
    try {
      const resp = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      });
      const data = (await resp.json()) as { ok?: boolean; message?: string };
      const ok = Boolean(data.ok && resp.ok);
      if (ok) {
        playSuccessSound();
      }
      setTestResults((prev) => ({
        ...prev,
        [providerId]: {
          ok,
          message: data.message || (ok ? 'Connection ready.' : 'Secret not configured yet.'),
        },
      }));
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: false, message: 'Unable to reach verification endpoint.' },
      }));
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FAFAFA] px-4 py-6 dark:bg-[#09090B] lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              AI Providers &amp; Environment Secrets
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              For security, API keys are never stored in the browser. Add your{' '}
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                Gemini, ChatGPT, Claude, Grok, DeepSeek, Mistral, Perplexity, Groq Llama, Qwen/OpenRouter, or Cohere
              </strong>{' '}
              key in{' '}
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                Settings &gt; Secrets
              </strong>{' '}
              using its secret name below, then test or refresh status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onRefreshProviders();
            }}
            disabled={isRefreshing}
            className="flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* Setup Guide Banner */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-[#141416] dark:text-zinc-200">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
            <span>
              <strong>3-step key setup:</strong> 1) Copy the variable name (e.g.{' '}
              <code className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">MISTRAL_API_KEY</code>) 2) Paste your secret into{' '}
              <strong>Settings &gt; Secrets</strong> 3) Click <strong>Test Connection</strong> below.
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {providers.map((provider) => {
            const testResult = testResults[provider.id];
            const isTesting = testingId === provider.id;
            return (
              <article
                key={provider.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {provider.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span>{provider.vendor}</span>
                        <span aria-hidden="true">·</span>
                        <code className="font-mono text-zinc-800 dark:text-zinc-200">
                          {provider.envVar}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopyEnv(provider.envVar)}
                          aria-label={`Copy secret variable name ${provider.envVar}`}
                          className="inline-flex h-6 items-center gap-1 rounded-md border border-zinc-200 px-1.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          {copiedEnv === provider.envVar ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy Name</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-1.5 text-xs font-medium shrink-0 ${
                        provider.configured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {provider.configured ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>Configured</span>
                        </>
                      ) : (
                        <>
                          <CircleDashed className="h-4 w-4 shrink-0" />
                          <span>Awaiting Secret</span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {provider.description}
                  </p>

                  <div className="mt-4 space-y-1.5 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Available Models
                    </div>
                    <div className="space-y-1">
                      {provider.models.map((model) => (
                        <div
                          key={model.id}
                          className="flex items-center justify-between text-xs py-1"
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-medium text-zinc-800 dark:text-zinc-100">
                              {formatModelName(model)}
                            </span>
                            <span className="ml-2 font-mono text-zinc-400 dark:text-zinc-500">
                              {model.contextWindow}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              const targetView: WorkspaceView = model.modalities.includes('video')
                                ? 'videos'
                                : model.modalities.includes('image')
                                  ? 'images'
                                  : 'chat';
                              onSelectModelAndNavigate(model.id, targetView);
                            }}
                            className="text-xs font-semibold text-zinc-900 hover:underline dark:text-zinc-100 whitespace-nowrap shrink-0"
                          >
                            Open Studio
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  {testResult && (
                    <div
                      className={`rounded-xl px-3 py-1.5 text-xs ${
                        testResult.ok
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {testResult.message}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <button
                      type="button"
                      onClick={() => void handleTestProvider(provider.id)}
                      disabled={isTesting}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {isTesting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <KeyRound className="h-3 w-3 text-zinc-600 dark:text-zinc-300" />
                      )}
                      <span>Test Connection</span>
                    </button>

                    <a
                      href={provider.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playClickSound()}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white whitespace-nowrap"
                    >
                      <span>API Docs</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
