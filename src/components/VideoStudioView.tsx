import { AlertCircle, Download, Film, Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { GeneratedVideoItem } from '../types/surge';
import { playClickSound, playSendSound } from '../lib/soundEffects';

interface VideoStudioViewProps {
  videos: GeneratedVideoItem[];
  onGenerateVideo: (opts: {
    prompt: string;
    aspectRatio: '16:9' | '9:16';
    duration: string;
    resolution: '360p' | '720p' | '1080p';
  }) => Promise<void>;
  onDeleteVideo: (id: string) => void;
  isGenerating: boolean;
  error: string | null;
  onDismissError: () => void;
}

export function VideoStudioView({
  videos,
  onGenerateVideo,
  onDeleteVideo,
  isGenerating,
  error,
  onDismissError,
}: VideoStudioViewProps) {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState('5s');
  const [resolution, setResolution] = useState<'360p' | '720p' | '1080p'>('720p');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    playSendSound();
    await onGenerateVideo({
      prompt: prompt.trim(),
      aspectRatio,
      duration,
      resolution,
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FAFAFA] px-4 py-6 dark:bg-[#09090B] lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141416]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Video Generation Studio
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Powered by Gemini Omni 1.2 Flash via Interactions API for text-to-video synthesis.
              </p>
            </div>
            <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              gemini-omni-1.2-flash
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="video-prompt-input" className="sr-only">
                Video prompt
              </label>
              <textarea
                id="video-prompt-input"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder="Describe camera movement, subject motion, lighting, and atmosphere..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5" role="group" aria-label="Video aspect ratio">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mr-1">
                    Ratio
                  </span>
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setAspectRatio(ratio);
                      }}
                      className={`h-8 rounded-lg px-2.5 font-mono text-xs font-medium transition-colors ${
                        aspectRatio === ratio
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="video-duration-select"
                    className="text-xs font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Duration
                  </label>
                  <select
                    id="video-duration-select"
                    value={duration}
                    onChange={(e) => {
                      playClickSound();
                      setDuration(e.target.value);
                    }}
                    className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="5s">5s</option>
                    <option value="8s">8s</option>
                    <option value="10s">10s</option>
                    <option value="15s">15s</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="video-resolution-select"
                    className="text-xs font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Resolution
                  </label>
                  <select
                    id="video-resolution-select"
                    value={resolution}
                    onChange={(e) => {
                      playClickSound();
                      setResolution(e.target.value as '360p' | '720p' | '1080p');
                    }}
                    className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs font-medium text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="360p">360p</option>
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={!prompt.trim() || isGenerating}
                className="flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Rendering Video...</span>
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    <span>Generate Video</span>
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
              Rendered Clips
            </h3>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {videos.length} clips
            </span>
          </div>

          {videos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-700">
              <Film className="mx-auto h-8 w-8 text-zinc-400 dark:text-zinc-500 mb-3" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                No rendered clips yet
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Enter a scene prompt above and click Generate Video to render an MP4 clip.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {videos.map((clip) => (
                <article
                  key={clip.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-[#141416]"
                >
                  <video
                    src={clip.videoUrl}
                    controls
                    playsInline
                    className="aspect-video w-full bg-black"
                  />
                  <div className="p-4">
                    <p className="text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                      {clip.prompt}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono tabular-nums">
                        {clip.aspectRatio} · {clip.duration} · {clip.resolution}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={clip.videoUrl}
                          download={`surgeai-${clip.id}.mp4`}
                          onClick={() => playClickSound()}
                          aria-label="Download generated video"
                          className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            onDeleteVideo(clip.id);
                          }}
                          aria-label={`Delete video ${clip.id}`}
                          className="rounded p-1 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
