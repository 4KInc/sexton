// The opt-in bell (task 4): one soft bell per lantern during the opening's count-up. Off by default. The choice is kept in
// localStorage. No audio file: each bell is a few sine partials made with WebAudio. Nothing plays under prefers-reduced-motion
// or unless the visitor has turned the toggle on. The audio context is made only when a bell is first needed (or when the
// toggle is turned on, which is a user gesture), never at load.
export const SOUND_KEY = 'sexton.sound';
/** True only when the visitor chose "on". Missing, blocked or any other value is off. */
export function soundOn(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}
export function rememberSound(storage: Pick<Storage, 'setItem'> | null, on: boolean): void {
  try {
    storage?.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Blocked storage: the choice lasts until the page closes.
  }
}
/** A bell sounds only when the toggle is on and the visitor has not asked for reduced motion. */
export const shouldChime = (o: { enabled: boolean; reduced: boolean }): boolean => o.enabled && !o.reduced;
/** The five notes of a major pentatonic scale, in Hz, from C5. Lantern k rings note k, so the opening climbs and wraps softly. */
const NOTES = [523.25, 587.33, 659.25, 783.99, 880];
/** A bell's partials: frequency ratio, loudness share, decay in seconds. The upper partials fade faster, as in a struck bell. */
const PARTIALS: readonly { ratio: number; share: number; decay: number }[] = [
  { ratio: 1, share: 1, decay: 0.9 },
  { ratio: 2.76, share: 0.3, decay: 0.55 },
  { ratio: 5.4, share: 0.1, decay: 0.3 },
];
/** The peak gain of one bell. Quiet on purpose: up to a dozen bells overlap during the opening. */
export const BELL_PEAK = 0.03;
export const bellFrequency = (index: number): number => NOTES[((index % NOTES.length) + NOTES.length) % NOTES.length]! * (index >= NOTES.length * 2 ? 2 : 1);
/** The small part of the Web Audio API a bell uses, so a test can pass a stand-in. */
export interface AudioParamLike {
  setValueAtTime: (v: number, t: number) => unknown;
  linearRampToValueAtTime: (v: number, t: number) => unknown;
  exponentialRampToValueAtTime: (v: number, t: number) => unknown;
  value?: number;
}
export interface AudioNodeLike {
  connect: (to: unknown) => unknown;
}
export interface OscillatorLike extends AudioNodeLike {
  type: string;
  frequency: { value: number };
  start: (t: number) => void;
  stop: (t: number) => void;
}
export interface GainLike extends AudioNodeLike {
  gain: AudioParamLike;
}
export interface AudioContextLike {
  currentTime: number;
  destination: unknown;
  state: string;
  resume: () => Promise<void> | void;
  close?: () => Promise<void> | void;
  createOscillator: () => OscillatorLike;
  createGain: () => GainLike;
}
export interface Bell {
  /** Makes the context now (call it from a click) so the first bell is not blocked by autoplay rules. Plays nothing. */
  prime: () => void;
  /** Plays one soft bell for lantern `index`. */
  ring: (index: number) => void;
  close: () => void;
}
/** `makeContext` is called at most once, and only from `prime` or `ring`. It may return null where WebAudio is missing. */
export function createBell(makeContext: () => AudioContextLike | null): Bell {
  let ctx: AudioContextLike | null = null;
  let tried = false;
  const get = (): AudioContextLike | null => {
    if (!tried) {
      tried = true;
      try {
        ctx = makeContext();
      } catch {
        ctx = null;
      }
    }
    return ctx;
  };
  const wake = (c: AudioContextLike): void => {
    try {
      if (c.state === 'suspended') void Promise.resolve(c.resume()).catch(() => undefined);
    } catch {
      // The browser refuses until a gesture: the bell stays silent.
    }
  };
  return {
    prime: () => {
      const c = get();
      if (c !== null) wake(c);
    },
    ring: (index) => {
      const c = get();
      if (c === null) return;
      wake(c);
      const t = c.currentTime;
      const base = bellFrequency(index);
      for (const p of PARTIALS) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * p.ratio;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(BELL_PEAK * p.share, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(t);
        osc.stop(t + p.decay + 0.05);
      }
    },
    close: () => {
      try {
        void Promise.resolve(ctx?.close?.()).catch(() => undefined);
      } catch {
        // Nothing to close.
      }
      ctx = null;
      tried = false;
    },
  };
}
/** The browser's AudioContext, or null where there is none. */
export function browserAudioContext(): AudioContextLike | null {
  const w = window as unknown as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike };
  const C = w.AudioContext ?? w.webkitAudioContext;
  return C === undefined ? null : new C();
}
