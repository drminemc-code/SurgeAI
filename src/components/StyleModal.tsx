import { Palette, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { StylePreset } from '../types/surge';
import { validateCustomStyleInput } from '../lib/modesAndStyles';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface StyleModalProps {
  open: boolean;
  onClose: () => void;
  styles: StylePreset[];
  activeStyleId: string;
  onSelectStyle: (styleId: string) => void;
  onCreateStyle: (input: Omit<StylePreset, 'id' | 'isBuiltin'>) => void;
  onDeleteStyle: (styleId: string) => void;
}

export function StyleModal({
  open,
  onClose,
  styles,
  activeStyleId,
  onSelectStyle,
  onCreateStyle,
  onDeleteStyle,
}: StyleModalProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [promptDirective, setPromptDirective] = useState('');
  const [category, setCategory] = useState<'chat' | 'design'>('design');
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomStyleInput({ name, description, promptDirective });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    playSuccessSound();
    onCreateStyle({
      name: name.trim(),
      category,
      description: description.trim(),
      promptDirective: promptDirective.trim(),
    });
    setName('');
    setDescription('');
    setPromptDirective('');
    setErrors({});
    setCreating(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Output and design styles"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141416]">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
              AI Styles &amp; Output Presets
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setCreating((c) => !c);
              }}
              className="flex h-8 items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{creating ? 'Back to Styles' : 'New Style'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                onClose();
              }}
              aria-label="Close styles dialog"
              className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[72vh] overflow-y-auto p-5">
          {creating ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="style-name-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Style Name
                </label>
                <input
                  id="style-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Clean Technical Brief"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
              </div>

              <div>
                <label
                  htmlFor="style-category-select"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Category
                </label>
                <select
                  id="style-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as 'chat' | 'design')}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="design">App / Visual Design Style</option>
                  <option value="chat">Writing / Reasoning Style</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="style-desc-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Short Description
                </label>
                <input
                  id="style-desc-input"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly describe the visual look or tone..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-red-500">{errors.description}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="style-directive-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Style Instructions
                </label>
                <textarea
                  id="style-directive-input"
                  rows={3}
                  value={promptDirective}
                  onChange={(e) => setPromptDirective(e.target.value)}
                  placeholder="Describe colors, layout patterns, tone, or structure to apply..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.promptDirective && (
                  <p className="mt-1 text-xs text-red-500">{errors.promptDirective}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setCreating(false);
                  }}
                  className="h-9 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Save Style
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {styles.map((style) => {
                const selected = style.id === activeStyleId;
                return (
                  <div
                    key={style.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                      selected
                        ? 'border-zinc-900 bg-zinc-100 dark:border-zinc-200 dark:bg-zinc-900'
                        : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {style.name}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400">
                            {style.isBuiltin ? 'Built-in' : 'Custom'} · {style.category}
                          </div>
                        </div>
                        {!style.isBuiltin && (
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              onDeleteStyle(style.id);
                            }}
                            aria-label={`Delete style ${style.name}`}
                            className="rounded p-1 text-zinc-400 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {style.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onSelectStyle(style.id);
                        onClose();
                      }}
                      className={`mt-3 h-8 w-full rounded-xl px-3 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {selected ? 'Active Style' : 'Apply Style'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
