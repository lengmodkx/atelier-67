/**
 * Pure WebAudio shutter feedback synthesis (~60 ms filtered noise burst plus a
 * subtle low mechanical click). No external assets; every failure is silent.
 */

export interface ShutterSoundController {
  prepareFromGesture(): void;
  play(): void;
  dispose(): void;
}

type AudioContextCtor = new () => AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  try {
    const g = globalThis as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    if (typeof g.AudioContext === 'function') return g.AudioContext;
    if (typeof g.webkitAudioContext === 'function') return g.webkitAudioContext;
  } catch {
    /* noop */
  }
  return null;
}

export function createShutterSoundController(): ShutterSoundController {
  let ctx: AudioContext | null = null;
  let disposed = false;

  const prepareFromGesture = () => {
    if (disposed) return;
    try {
      if (!ctx) {
        const Ctor = getAudioContextCtor();
        if (!Ctor) return;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const result = ctx.resume();
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => undefined);
        }
      }
    } catch {
      /* audio feedback is a progressive enhancement */
    }
  };

  const play = () => {
    if (disposed || !ctx) return;
    try {
      const audio = ctx;
      const now = typeof audio.currentTime === 'number' && Number.isFinite(audio.currentTime)
        ? audio.currentTime
        : 0;
      const sampleRate =
        typeof audio.sampleRate === 'number' && audio.sampleRate > 0 ? audio.sampleRate : 44100;
      const duration = 0.06;

      // Short filtered noise burst (the actual shutter curtain "clack").
      const frameCount = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = audio.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        const t = i / frameCount;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4);
      }
      const noise = audio.createBufferSource();
      noise.buffer = buffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.Q.setValueAtTime(0.75, now);
      const noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.42, now + 0.004);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(audio.destination);
      noise.start(now);
      noise.stop(now + duration);

      // Subtle low mechanical click oscillator envelope.
      const click = audio.createOscillator();
      click.type = 'triangle';
      click.frequency.setValueAtTime(155, now);
      click.frequency.exponentialRampToValueAtTime(72, now + 0.045);
      const clickGain = audio.createGain();
      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.exponentialRampToValueAtTime(0.24, now + 0.005);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
      click.connect(clickGain);
      clickGain.connect(audio.destination);
      click.start(now);
      click.stop(now + 0.055);
    } catch {
      /* never disrupt capture */
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    const audio = ctx;
    ctx = null;
    if (!audio) return;
    try {
      const result = typeof audio.close === 'function' ? audio.close() : undefined;
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => undefined);
      }
    } catch {
      /* noop */
    }
  };

  return { prepareFromGesture, play, dispose };
}
