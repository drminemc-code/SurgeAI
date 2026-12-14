import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  Files,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChatThread } from '../types/surge';
import { formatModelName, getModelById } from '../lib/models';
import { formatThreadForClipboard } from '../lib/threadActions';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface ThreadActionModalProps {
  thread: ChatThread | null;
  onClose: () => void;
  onRename: (threadId: string, newTitle: string) => void;
  onTogglePin: (threadId: string) => void;
  onDuplicate: (threadId: string) => void;
  onToggleArchive: (threadId: string, archived: boolean) => void;
  onDelete: (threadId: string) => void;
}

export function ThreadActionModal({
  thread,
  onClose,
  onRename,
  onTogglePin,
  onDuplicate,
  onToggleArchive,
  onDelete,
}: ThreadActionModalProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!thread) {
      setRenaming(false);
      setCopied(false);
      return;
    }
    setDraftTitle(thread.title);
    setRenaming(false);
    setCopied(false);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [thread, onClose]);

  if (!thread) return null;

  const modelLabel = formatModelName(getModelById(thread.modelId)) || thread.modelId;

  const handleCopyConversation = async () => {
    playClickSound();
    try {
      await navigator.clipboard.writeText(formatThreadForClipboard(thread));
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        onClose();
      }, 650);
    } catch {
      // Ignore clipboard permissions error
    }
  };

  const handleExportMarkdown = () => {
    playSuccessSound();
    const text = formatThreadForClipboard(thread);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${thread.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chat-thread'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    playSuccessSound();
    onRename(thread.id, draftTitle.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Thread actions for ${thread.title}`}
      onClick={() => {
        playClickSound();
        onClose();
      }}
      className="fixed inset-0 z-60 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#141416]"
      >
        <div className="sm:hidden flex justify-center pt-2.5">
          <div className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        {/* Thread Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {thread.title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
              {modelLabel} · {thread.messages.length} messages
              {thread.pinned ? ' · Pinned' : ''}
              {thread.archived ? ' · Archived' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onClose();
            }}
            aria-label="Close thread actions"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-2">
          {renaming ? (
            <form onSubmit={handleSubmitRename} className="space-y-2.5 pb-1">
              <label htmlFor="rename-thread-input" className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                New Thread Name
              </label>
              <input
                id="rename-thread-input"
                type="text"
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={80}
                className="h-10 w-full rounded-xl border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setRenaming(false);
                  }}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!draftTitle.trim()}
                  className="h-9 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Save Name
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50/60 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/50">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setRenaming(true);
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Pencil className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  <span>Rename</span>
                </button>

                {!thread.archived && (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onTogglePin(thread.id);
                      onClose();
                    }}
                    className="flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {thread.pinned ? (
                      <>
                        <PinOff className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Unpin from top</span>
                      </>
                    ) : (
                      <>
                        <Pin className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Pin to top</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopyConversation()}
                  className="flex min-h-[46px] w-full items-center justify-between px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-3">
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                    )}
                    <span>{copied ? 'Copied conversation' : 'Copy conversation'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playSuccessSound();
                    onDuplicate(thread.id);
                    onClose();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Files className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  <span>Duplicate</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  <span>Export Markdown (.md)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    onToggleArchive(thread.id, !Boolean(thread.archived));
                    onClose();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 px-4 text-left text-sm font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  {thread.archived ? (
                    <>
                      <ArchiveRestore className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                      <span>Unarchive thread</span>
                    </>
                  ) : (
                    <>
                      <Archive className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                      <span>Archive thread</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onDelete(thread.id);
                  onClose();
                }}
                className="flex min-h-[46px] w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50/70 px-4 text-left text-sm font-semibold text-red-600 hover:bg-red-100/80 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete thread</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
