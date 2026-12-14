import { signInWithPopup } from 'firebase/auth';
import {
  Brain,
  CheckCircle2,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { auth, googleProvider } from '../firebase';
import { playClickSound, playSuccessSound } from '../lib/soundEffects';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
}

const FEATURES = [
  {
    icon: Brain,
    title: 'One Memory Across Every Model',
    desc: 'Save facts and preferences once — Gemini, Claude, ChatGPT, and Grok all remember.',
  },
  {
    icon: Layers,
    title: 'Multi-Provider AI Workspace',
    desc: 'Switch instantly between 36+ models, App Studio, Image Studio, and Video Studio.',
  },
  {
    icon: Sparkles,
    title: 'Liquid Glass & Custom Styles',
    desc: 'Sync your favorite models, Liquid Glass designs, and custom prompt styles to the cloud.',
  },
  {
    icon: ShieldCheck,
    title: 'Owner-Only Cloud Security',
    desc: 'Private Firestore storage verified via Google Sign-In with strict user isolation.',
  },
];

export function AuthModal({ open, initialMode = 'signin', onClose }: AuthModalProps) {
  const [tab, setTab] = useState<'signin' | 'signup'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogleAuth = async () => {
    playClickSound();
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      playSuccessSound();
      onClose();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Popup was blocked by the browser. Allow popups or continue as a local guest.');
      } else {
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or create SurgeAI account"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="surge-glass-panel relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl border border-sky-300/45 bg-white shadow-2xl md:grid-cols-2 dark:border-sky-500/30 dark:bg-[#091326]">
        {/* Close button */}
        <button
          type="button"
          onClick={() => {
            playClickSound();
            onClose();
          }}
          aria-label="Close sign in dialog"
          className="absolute right-3.5 top-3.5 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-sky-500/15 hover:text-sky-500"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Zenuxs-inspired Brand & Value Showcase */}
        <div className="flex flex-col justify-between bg-linear-to-br from-sky-500 via-blue-600 to-indigo-700 p-6 text-white sm:p-7">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 overflow-hidden rounded-xl border border-white/40 bg-slate-950 shadow-md">
                <img
                  src="/assets/aistudio/Neon_AI_Chatbot_S_Emblem_aca901e5.png"
                  alt="SurgeAI emblem"
                  className="h-full w-full object-cover"
                />
              </span>
              <span className="font-display text-lg font-bold tracking-tight">SurgeAI</span>
            </div>

            <h2 className="mt-5 font-display text-2xl font-bold leading-tight text-balance">
              One memory. Every AI.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-sky-100/90">
              Sign in or create your SurgeAI account to sync your personal AI memory, custom styles, and favorite models across sessions.
            </p>
          </div>

          <ul className="mt-6 space-y-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <li key={feat.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Icon className="h-3.5 w-3.5 text-sky-100" />
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-white">{feat.title}</div>
                    <div className="text-[11px] leading-snug text-sky-100/80">{feat.desc}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right Sign In / Create Account Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <div className="mb-5 flex rounded-xl border border-sky-200/80 bg-sky-50/80 p-1 dark:border-sky-500/25 dark:bg-[#070E1C]">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('signin');
                setError(null);
              }}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                tab === 'signin'
                  ? 'bg-linear-to-r from-sky-500 to-blue-600 text-white surge-btn-glow'
                  : 'text-slate-600 hover:text-blue-700 dark:text-sky-200/75'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setTab('signup');
                setError(null);
              }}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                tab === 'signup'
                  ? 'bg-linear-to-r from-sky-500 to-blue-600 text-white surge-btn-glow'
                  : 'text-slate-600 hover:text-blue-700 dark:text-sky-200/75'
              }`}
            >
              Create Account
            </button>
          </div>

          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-sky-50">
            {tab === 'signin' ? 'Welcome back to SurgeAI' : 'Create your SurgeAI account'}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-sky-300/75">
            {tab === 'signin'
              ? 'Continue with Google to restore your synced One Memory, custom styles, and pinned AI models.'
              : 'Instant 1-click Google account setup — your workspace preferences and AI memories sync automatically.'}
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => void handleGoogleAuth()}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-linear-to-r from-sky-500 to-blue-600 px-4 py-3 text-sm font-semibold text-white transition-all hover:from-sky-400 hover:to-blue-500 surge-btn-glow disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
              )}
              <span>
                {loading
                  ? 'Connecting...'
                  : tab === 'signin'
                    ? 'Continue with Google'
                    : 'Sign Up with Google'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-sky-100 dark:border-sky-500/25 dark:bg-[#070E1C] dark:text-sky-200 dark:hover:bg-sky-500/15"
            >
              <span>Continue as Guest (Local Storage)</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center gap-2 border-t border-sky-200/70 pt-4 text-[11px] text-slate-500 dark:border-sky-500/20 dark:text-sky-300/70">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />
            <span>
              Guest mode works immediately offline; Google Sign-In enables cloud sync.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
