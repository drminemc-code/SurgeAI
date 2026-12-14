let sharedAudioCtx: AudioContext | null = null;
let soundEnabledState = true;

export function setSoundEffectsEnabled(enabled: boolean): void {
  soundEnabledState = enabled;
}

export function isSoundEffectsEnabled(): boolean {
  return soundEnabledState;
}

function getAudioContext(): AudioContext | null {
  if (!soundEnabledState || typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(opts: {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
    }

    const peak = opts.gain ?? 0.045;
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + opts.duration + 0.01);
  } catch {
    // Ignore audio errors when context is unavailable
  }
}

export function playClickSound(): void {
  playTone({ freq: 520, endFreq: 760, duration: 0.055, type: 'sine', gain: 0.04 });
}

export function playModeSound(modeIndex = 0): void {
  const base = 440 + modeIndex * 55;
  playTone({ freq: base, endFreq: base * 1.25, duration: 0.08, type: 'triangle', gain: 0.045 });
}

export function playSendSound(): void {
  playTone({ freq: 480, endFreq: 640, duration: 0.075, type: 'sine', gain: 0.04 });
  playTone({ freq: 640, endFreq: 880, duration: 0.09, type: 'sine', gain: 0.035, delay: 0.05 });
}

export function playSuccessSound(): void {
  playTone({ freq: 587.33, duration: 0.09, type: 'sine', gain: 0.04 });
  playTone({ freq: 880, duration: 0.14, type: 'sine', gain: 0.04, delay: 0.07 });
}
