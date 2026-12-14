import { Brain, HardDrive, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { MemoryCategory, UserMemory } from '../types/surge';
import { validateMemoryInput } from '../lib/modesAndStyles';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface MemoryModalProps {
  open: boolean;
  onClose: () => void;
  memories: UserMemory[];
  onAddMemory: (input: {
    title: string;
    content: string;
    category: MemoryCategory;
  }) => Promise<void> | void;
  onToggleMemory: (memoryId: string, enabled: boolean) => Promise<void> | void;
  onDeleteMemory: (memoryId: string) => Promise<void> | void;
}

const CATEGORIES: Array<{ id: MemoryCategory; label: string }> = [
  { id: 'preference', label: 'Preference' },
  { id: 'project', label: 'Project' },
  { id: 'style', label: 'Style' },
  { id: 'fact', label: 'Fact' },
];

export function MemoryModal({
  open,
  onClose,
  memories,
  onAddMemory,
  onToggleMemory,
  onDeleteMemory,
}: MemoryModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!open) return null;

  const activeCount = memories.filter((m) => m.enabled).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateMemoryInput({ title, content });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    playSuccessSound();
    await onAddMemory({
      title: title.trim(),
      content: content.trim(),
      category,
    });
    setTitle('');
    setContent('');
    setErrors({});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="One Memory manager"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141416]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
              <Brain className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                One Memory
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {activeCount} active across all AI models ·{' '}
                <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
                  <HardDrive className="h-3 w-3" /> Saved on this device
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              onClose();
            }}
            aria-label="Close One Memory dialog"
            className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="memory-title-input"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                >
                  Memory Label
                </label>
                <input
                  id="memory-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Tech Stack, Tone Preference, Current Project"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title}</p>}
              </div>

              <div>
                <label
                  htmlFor="memory-category-select"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                >
                  Category
                </label>
                <select
                  id="memory-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="memory-content-input"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                What should every AI remember?
              </label>
              <textarea
                id="memory-content-input"
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="e.g. I build React + TypeScript apps and prefer concise code examples without filler."
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              {errors.content && <p className="mt-1 text-xs text-red-500">{errors.content}</p>}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add to One Memory</span>
              </button>
            </div>
          </form>

          {/* Saved Memories */}
          <div className="space-y-2">
            {memories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 py-8 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                No memories saved yet. Add your first preference above so Gemini, Claude, ChatGPT, Mistral, and Grok all remember it.
              </div>
            ) : (
              memories.map((mem) => (
                <div
                  key={mem.id}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                    mem.enabled
                      ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-200 dark:bg-zinc-900'
                      : 'border-zinc-200 bg-zinc-50 opacity-65 dark:border-zinc-800 dark:bg-zinc-900/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-display font-semibold text-zinc-900 dark:text-zinc-100">
                        {mem.title}
                      </span>
                      <span aria-hidden="true" className="text-zinc-400">
                        ·
                      </span>
                      <span className="capitalize text-zinc-500 dark:text-zinc-400">
                        {mem.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {mem.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={mem.enabled}
                      aria-label={`Toggle memory ${mem.title}`}
                      onClick={() => {
                        playClickSound();
                        void onToggleMemory(mem.id, !mem.enabled);
                      }}
                      className={`relative inline-flex h-5 w-9 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        mem.enabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                          mem.enabled
                            ? 'translate-x-4 bg-white dark:bg-zinc-950'
                            : 'translate-x-0 bg-white'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        void onDeleteMemory(mem.id);
                      }}
                      aria-label={`Delete memory ${mem.title}`}
                      className="rounded p-1 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
