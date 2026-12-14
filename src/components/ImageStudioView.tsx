import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { GeneratedImageItem } from '../types/surge';
import { formatModelName, getModelById, getModelsForModality } from '../lib/models';
import { playClickSound, playSendSound } from '../lib/soundEffects';

interface ImageStudioViewProps {
  images: GeneratedImageItem[];
  onGenerateImage: (opts: {
    prompt: string;
    modelId: string;
    aspectRatio: '1:1' | '16:9' | '4:3' | '9:16';
    resolution: '1K' | '2K';
  }) => Promise<void>;
  onDeleteImage: (id: string) => void;
  isGenerating: boolean;
  error: string | null;
  onDismissError: () => void;
}

const ASPECT_RATIOS: Array<'1:1' | '16:9' | '4:3' | '9:16'> = ['1:1', '16:9', '4:3', '9:16'];

function ImageCard({
  item,
  onInspect,
  onDelete,
}: {
  item: GeneratedImageItem;
  onInspect: () => void;
  onDelete: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const modelLabel = formatModelName(getModelById(item.modelId)) || item.modelId;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-[#141416]">
      <div className="relative aspect-4/3 w-full overflow-hidden bg-zinc-900">
        {failed ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-900 p-4 text-center">
            <ImageIcon className="h-8 w-8 text-zinc-400 mb-2" />
            <span className="text-xs text-zinc-300 line-clamp-2">{item.prompt}</span>
          </div>
        ) : (
          <img
            src={item.imageUrl}
            alt={item.prompt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        )}
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onInspect();
            }}
            aria-label={`Inspect image: ${item.prompt.slice(0, 32)}`}
            className="rounded-lg bg-zinc-950/75 p-1.5 text-white backdrop-blur-xs hover:bg-zinc-900"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onDelete();
            }}
            aria-label={`Delete image: ${item.prompt.slice(0, 32)}`}
            className="rounded-lg bg-zinc-950/75 p-1.5 text-white backdrop-blur-xs hover:bg-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <p className="line-clamp-2 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
          {item.prompt}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-1.5 truncate font-mono tabular-nums">
            <span>{item.aspectRatio}</span>
            <span aria-hidden="true">·</span>
            <span>{item.resolution}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-sans">{modelLabel}</span>
          </div>
          <a
            href={item.imageUrl}
            download={`surgeai-${item.id}.png`}
            onClick={() => playClickSound()}
            aria-label="Download generated image"
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function ImageStudioView({
  images,
  onGenerateImage,
  onDeleteImage,
  isGenerating,
  error,
  onDismissError,
}: ImageStudioViewProps) {
  const imageModels = getModelsForModality('image');
  const [prompt, setPrompt] = useState('');
  const [modelId, setModelId] = useState(imageModels[0]?.id ?? 'gemini-3.1-flash-lite-image');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '4:3' | '9:16'>('16:9');
  const [resolution, setResolution] = useState<'1K' | '2K'>('1K');
  const [inspectedItem, setInspectedItem] = useState<GeneratedImageItem | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    playSendSound();
    await onGenerateImage({
      prompt: prompt.trim(),
      modelId,
      aspectRatio,
      resolution,
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FAFAFA] px-4 py-6 dark:bg-[#09090B] lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Image Generation Studio
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Synthesize high-craft imagery with Gemini Flash Image, Nano Banana 3, or DALL-E 3.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="image-prompt-input" className="sr-only">
                Image prompt
              </label>
              <textarea
                id="image-prompt-input"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder="Describe lighting, subject, lens, material, and composition..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="image-model-select"
                    className="text-xs font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Model
                  </label>
                  <select
                    id="image-model-select"
                    value={modelId}
                    onChange={(e) => {
                      playClickSound();
                      setModelId(e.target.value);
                    }}
                    className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {imageModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatModelName(m)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5" role="group" aria-label="Aspect ratio">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mr-1">
                    Ratio
                  </span>
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setAspectRatio(ratio);
                      }}
                      className={`h-8 rounded-lg px-2.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                        aspectRatio === ratio
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>

                {modelId === 'gemini-nano-banana-3' && (
                  <div className="flex items-center gap-1.5" role="group" aria-label="Resolution">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mr-1">
                      Size
                    </span>
                    {(['1K', '2K'] as const).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setResolution(res);
                        }}
                        className={`h-8 rounded-lg px-2.5 font-mono text-xs font-medium transition-colors ${
                          resolution === res
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={!prompt.trim() || isGenerating}
                className="flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Rendering...</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-4 w-4" />
                    <span>Generate Image</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onDismissError();
                }}
                className="underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Studio Gallery
            </h3>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {images.length} assets
            </span>
          </div>

          {images.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 py-14 text-center dark:border-zinc-700">
              <ImageIcon className="mx-auto h-8 w-8 text-zinc-400 dark:text-zinc-500 mb-2" />
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Generated images will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((item) => (
                <ImageCard
                  key={item.id}
                  item={item}
                  onInspect={() => setInspectedItem(item)}
                  onDelete={() => onDeleteImage(item.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {inspectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspect generated image"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="relative max-w-4xl w-full overflow-hidden rounded-2xl border border-zinc-800 bg-[#141416] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <span className="truncate text-xs font-medium text-zinc-100">
                {inspectedItem.prompt}
              </span>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setInspectedItem(null);
                }}
                aria-label="Close image preview"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-[#09090B] flex items-center justify-center p-4">
              <img
                src={inspectedItem.imageUrl}
                alt={inspectedItem.prompt}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] w-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
