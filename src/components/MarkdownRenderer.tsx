import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Code2, Copy, Play, Terminal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playClickSound } from '../lib/soundEffects';

interface MarkdownRendererProps {
  content: string;
  onOpenCodeInAppStudio?: (htmlCode: string) => void;
}

function buildSandboxRunnerDoc(code: string, runId: string): string {
  const escapedCode = JSON.stringify(code);
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
(function() {
  const runId = ${JSON.stringify(runId)};
  const logs = [];
  const formatVal = (v) => {
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v, null, 2); } catch { return String(v); }
  };
  console.log = (...args) => logs.push(args.map(formatVal).join(' '));
  console.info = (...args) => logs.push(args.map(formatVal).join(' '));
  console.warn = (...args) => logs.push('[warn] ' + args.map(formatVal).join(' '));
  console.error = (...args) => logs.push('[error] ' + args.map(formatVal).join(' '));
  try {
    const src = ${escapedCode};
    const fn = new Function(src);
    const ret = fn();
    if (ret !== undefined) {
      logs.push('=> ' + formatVal(ret));
    }
    window.parent.postMessage({ type: 'SURGE_RUN_RESULT', runId, ok: true, output: logs.join('\\n') || '(Executed with no console output)' }, '*');
  } catch (err) {
    window.parent.postMessage({ type: 'SURGE_RUN_RESULT', runId, ok: false, output: (logs.length ? logs.join('\\n') + '\\n' : '') + String(err) }, '*');
  }
})();
</script>
</body>
</html>`;
}

function CodeBlock({
  language,
  code,
  onOpenCodeInAppStudio,
}: {
  language: string;
  code: string;
  onOpenCodeInAppStudio?: (htmlCode: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [runState, setRunState] = useState<{
    mode: 'js' | 'html';
    runId: string;
    srcDoc: string;
    output?: string;
    ok?: boolean;
  } | null>(null);

  const normalizedLang = language.toLowerCase();
  const isHtmlPreviewable =
    normalizedLang === 'html' || /<!doctype\s+html|<html[\s>]/i.test(code);
  const isJsRunnable =
    normalizedLang === 'js' ||
    normalizedLang === 'javascript';

  useEffect(() => {
    if (!runState || runState.mode !== 'js') return;
    const handleMsg = (event: MessageEvent) => {
      const payload = event.data as {
        type?: string;
        runId?: string;
        ok?: boolean;
        output?: string;
      };
      if (payload?.type === 'SURGE_RUN_RESULT' && payload.runId === runState.runId) {
        setRunState((prev) =>
          prev && prev.runId === payload.runId
            ? { ...prev, output: payload.output ?? '', ok: payload.ok }
            : prev,
        );
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, [runState]);

  const handleCopy = async () => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRun = () => {
    playClickSound();
    const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    if (isHtmlPreviewable) {
      setRunState({
        mode: 'html',
        runId,
        srcDoc: code,
      });
    } else if (isJsRunnable) {
      setRunState({
        mode: 'js',
        runId,
        srcDoc: buildSandboxRunnerDoc(code, runId),
        output: 'Running in sandbox...',
        ok: true,
      });
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900 px-3.5 py-2">
        <span className="font-mono text-xs text-zinc-400">{language || 'code'}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {(isJsRunnable || isHtmlPreviewable) && (
            <button
              type="button"
              onClick={handleRun}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              <Play className="h-3 w-3" />
              <span>Run Code</span>
            </button>
          )}
          {isHtmlPreviewable && onOpenCodeInAppStudio && (
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onOpenCodeInAppStudio(code);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-950 hover:bg-white whitespace-nowrap"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Preview in App Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800 whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs leading-relaxed text-zinc-100">
        <code>{code}</code>
      </pre>

      {runState && (
        <div className="border-t border-zinc-800 bg-[#09090B] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-300">
            <span className="flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                {runState.mode === 'html' ? 'Live Sandbox Preview' : 'Sandbox Output'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setRunState(null);
              }}
              aria-label="Close code output"
              className="rounded p-0.5 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {runState.mode === 'html' ? (
            <iframe
              key={runState.runId}
              title="Sandboxed HTML execution"
              srcDoc={runState.srcDoc}
              sandbox="allow-scripts"
              className="h-56 w-full rounded-lg border border-zinc-700 bg-white"
            />
          ) : (
            <>
              <iframe
                key={runState.runId}
                title="Sandboxed JS execution"
                srcDoc={runState.srcDoc}
                sandbox="allow-scripts"
                className="hidden"
              />
              <pre
                className={`overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs ${
                  runState.ok === false
                    ? 'border-red-500/40 bg-red-950/30 text-red-300'
                    : 'border-zinc-800 bg-zinc-950 text-emerald-300'
                }`}
              >
                {runState.output}
              </pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function MarkdownRenderer({ content, onOpenCodeInAppStudio }: MarkdownRendererProps) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 mt-4">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50 mt-3">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50 mt-2">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          a: ({ href, children }) => {
            const safeHref = href && /^https?:\/\//i.test(href) ? href : undefined;
            return safeHref ? (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-zinc-900 underline underline-offset-2 hover:text-zinc-600 dark:text-zinc-100 dark:hover:text-zinc-300"
              >
                {children}
              </a>
            ) : (
              <span>{children}</span>
            );
          },
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');
            if (isBlock) {
              return (
                <CodeBlock
                  language={match?.[1] ?? 'text'}
                  code={text}
                  onOpenCodeInAppStudio={onOpenCodeInAppStudio}
                />
              );
            }
            return (
              <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs text-zinc-900 dark:bg-zinc-800 dark:text-zinc-200">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
