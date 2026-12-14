import { Blocks, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { PluginDefinition } from '../types/surge';
import { validateCustomPluginInput } from '../lib/plugins';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface PluginsViewProps {
  plugins: PluginDefinition[];
  activePluginIds: string[];
  onTogglePlugin: (pluginId: string) => void;
  onCreatePlugin: (plugin: Omit<PluginDefinition, 'id' | 'isBuiltin'>) => void;
  onDeletePlugin: (pluginId: string) => void;
  onUsePluginInChat: (plugin: PluginDefinition) => void;
}

export function PluginsView({
  plugins,
  activePluginIds,
  onTogglePlugin,
  onCreatePlugin,
  onDeletePlugin,
  onUsePluginInChat,
}: PluginsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [samplePrompt, setSamplePrompt] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomPluginInput({ name, description, instructions });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    playSuccessSound();
    onCreatePlugin({
      name: name.trim(),
      category: 'custom',
      description: description.trim(),
      instructions: instructions.trim(),
      enabledByDefault: true,
      samplePrompt: samplePrompt.trim() || `Run ${name.trim()} on my request.`,
    });
    setName('');
    setDescription('');
    setInstructions('');
    setSamplePrompt('');
    setErrors({});
    setModalOpen(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FAFAFA] px-4 py-6 dark:bg-[#09090B] lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Plugins &amp; Tool Extensions
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Enable grounding tools, deterministic compute functions, or create custom instruction plugins for your active chat thread.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setModalOpen(true);
            }}
            className="flex h-9 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New Plugin</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plugins.map((plugin) => {
            const isEnabled = activePluginIds.includes(plugin.id);
            return (
              <article
                key={plugin.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors dark:bg-[#141416] ${
                  isEnabled
                    ? 'border-zinc-900 dark:border-zinc-200'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {plugin.name}
                      </h3>
                      <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {plugin.isBuiltin ? 'Built-in Tool' : 'Custom Plugin'} · {plugin.category}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      aria-label={`Toggle ${plugin.name}`}
                      onClick={() => {
                        playClickSound();
                        onTogglePlugin(plugin.id);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        isEnabled
                          ? 'bg-zinc-900 dark:bg-zinc-100'
                          : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-xs transition-transform ${
                          isEnabled
                            ? 'translate-x-5 bg-white dark:bg-zinc-950'
                            : 'translate-x-0 bg-white'
                        }`}
                      />
                    </button>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {plugin.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      onUsePluginInChat(plugin);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
                  >
                    <Blocks className="h-3.5 w-3.5" />
                    <span>Try in Chat</span>
                  </button>
                  {!plugin.isBuiltin && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        onDeletePlugin(plugin.id);
                      }}
                      aria-label={`Delete plugin ${plugin.name}`}
                      className="rounded p-1 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create custom plugin"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#141416]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Create Custom Plugin
              </h3>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setModalOpen(false);
                }}
                aria-label="Close plugin dialog"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="plugin-name-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Plugin Name
                </label>
                <input
                  id="plugin-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. SQL Query Optimizer"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
              </div>

              <div>
                <label
                  htmlFor="plugin-desc-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Description
                </label>
                <input
                  id="plugin-desc-input"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short summary of what this plugin equips the model to do"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-red-500">{errors.description}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="plugin-inst-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  System Instructions
                </label>
                <textarea
                  id="plugin-inst-input"
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Exact behavioral rules, output format, or workflow steps injected when active..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
                {errors.instructions && (
                  <p className="mt-1 text-xs text-red-500">{errors.instructions}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="plugin-sample-input"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1"
                >
                  Sample Prompt (Optional)
                </label>
                <input
                  id="plugin-sample-input"
                  type="text"
                  value={samplePrompt}
                  onChange={(e) => setSamplePrompt(e.target.value)}
                  placeholder="e.g. Optimize this PostgreSQL join query for latency."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setModalOpen(false);
                  }}
                  className="h-9 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Save Plugin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
