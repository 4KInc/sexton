// @vitest-environment happy-dom
// The opt-in bell: off by default, kept in localStorage, silent under reduced motion, and made without audio files or new packages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findHits } from '../scripts/check-language.ts';
import { SOUND } from '../src/ui/copy.ts';
import type { UiRegister } from '../src/ui/register.ts';
import { BELL_PEAK, SOUND_KEY, bellFrequency, createBell, rememberSound, shouldChime, soundOn } from '../src/ui/sound.ts';
import type { AudioContextLike } from '../src/ui/sound.ts';
import { heroHtml, mountChurchyard } from '../src/ui/views/churchyard.ts';
const ROOT = process.cwd();
const real = JSON.parse(readFileSync(join(ROOT, 'data/register.json'), 'utf8')) as UiRegister;
const store = (initial?: string): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; data: Map<string, string> } => {
  const data = new Map<string, string>(initial === undefined ? [] : [[SOUND_KEY, initial]]);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), data };
};
describe('the choice', () => {
  it('is off by default: nothing stored, blocked storage, or any value but "on"', () => {
    expect(soundOn(null)).toBe(false);
    expect(soundOn(store())).toBe(false);
    expect(soundOn(store('off'))).toBe(false);
    expect(soundOn(store('yes'))).toBe(false);
    expect(soundOn({ getItem: () => { throw new Error('blocked'); } })).toBe(false);
  });
  it('is kept: "on" and "off" are written, and blocked storage does not throw', () => {
    const s = store();
    rememberSound(s, true);
    expect(soundOn(s)).toBe(true);
    rememberSound(s, false);
    expect(s.data.get(SOUND_KEY)).toBe('off');
    expect(() => rememberSound({ setItem: () => { throw new Error('blocked'); } }, true)).not.toThrow();
  });
  it('plays only when the toggle is on and reduced motion is not asked for', () => {
    expect(shouldChime({ enabled: false, reduced: false })).toBe(false);
    expect(shouldChime({ enabled: false, reduced: true })).toBe(false);
    expect(shouldChime({ enabled: true, reduced: true })).toBe(false);
    expect(shouldChime({ enabled: true, reduced: false })).toBe(true);
  });
});
describe('the bell', () => {
  const fakeContext = (): AudioContextLike & { oscillators: number; started: number } => {
    const c = {
      oscillators: 0,
      started: 0,
      currentTime: 1,
      destination: {},
      state: 'running',
      resume: () => undefined,
      createOscillator: () => {
        c.oscillators += 1;
        return { type: '', frequency: { value: 0 }, connect: () => undefined, start: () => void (c.started += 1), stop: () => undefined };
      },
      createGain: () => ({ connect: () => undefined, gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined } }),
    };
    return c;
  };
  it('makes no audio context until a bell is asked for', () => {
    const make = vi.fn(() => fakeContext());
    const bell = createBell(make);
    expect(make).not.toHaveBeenCalled();
    bell.ring(0);
    expect(make).toHaveBeenCalledTimes(1);
    bell.ring(1);
    expect(make).toHaveBeenCalledTimes(1);
  });
  it('rings three sine partials per bell, quietly, from notes of one scale', () => {
    const c = fakeContext();
    createBell(() => c).ring(3);
    expect(c.oscillators).toBe(3);
    expect(c.started).toBe(3);
    expect(BELL_PEAK).toBeLessThanOrEqual(0.05);
    expect(bellFrequency(0)).toBeCloseTo(523.25, 2);
    expect(bellFrequency(5)).toBe(bellFrequency(0));
  });
  it('stays silent, and does not throw, where there is no WebAudio or the context fails', () => {
    expect(() => createBell(() => null).ring(0)).not.toThrow();
    expect(() => createBell(() => { throw new Error('no audio'); }).ring(0)).not.toThrow();
  });
  it('uses no audio file and no new package', () => {
    const src = readFileSync(join(ROOT, 'src/ui/sound.ts'), 'utf8');
    expect(src).not.toMatch(/\.(mp3|wav|ogg|m4a|aac)\b|new Audio\(|<audio|fetch\(/);
    expect(src).not.toMatch(/^import .* from '(?!\.)/m);
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual(['@modelcontextprotocol/sdk', 'ag-grid-community', 'marked', 'zod']);
  });
});
describe('the toggle in the page', () => {
  it('is a switch labelled Sound, off when the page is drawn, and its words pass the language check', () => {
    const html = heroHtml(real);
    expect(html).toMatch(/<button type="button" class="sound-toggle" id="sound-toggle" data-sound-toggle role="switch" aria-checked="false"/);
    expect(html).toContain(`</span>${SOUND.label}</button>`);
    expect(SOUND.label).toBe('Sound');
    expect(findHits(`${SOUND.label} ${SOUND.hint}`, 'sound')).toEqual([]);
  });
});
describe('the opening with the bell', () => {
  let t = 0;
  let queue: (() => void)[] = [];
  let contexts = 0;
  let oscillators = 0;
  let reduced = false;
  beforeEach(() => {
    t = 0;
    queue = [];
    contexts = 0;
    oscillators = 0;
    reduced = false;
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.spyOn(performance, 'now').mockImplementation(() => t);
    window.requestAnimationFrame = ((cb: () => void) => queue.push(cb)) as unknown as typeof window.requestAnimationFrame;
    window.cancelAnimationFrame = (() => undefined) as typeof window.cancelAnimationFrame;
    window.matchMedia = ((q: string) => ({ matches: reduced && /reduced-motion/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined })) as unknown as typeof window.matchMedia;
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      currentTime = 0;
      destination = {};
      state = 'running';
      constructor() {
        contexts += 1;
      }
      resume(): void {}
      close(): void {}
      createOscillator(): unknown {
        oscillators += 1;
        return { type: '', frequency: { value: 0 }, connect: () => undefined, start: () => undefined, stop: () => undefined };
      }
      createGain(): unknown {
        return { connect: () => undefined, gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined } };
      }
    };
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const play = (): { stop: () => void; root: HTMLElement } => {
    const root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.append(root);
    const stop = mountChurchyard(root, real, false, new URLSearchParams('demo=1'));
    for (let i = 0; i < 40; i++) {
      t += 100;
      const run = queue;
      queue = [];
      for (const cb of run) cb();
    }
    return { stop, root };
  };
  it('plays nothing and makes no audio context while the toggle is off (the default)', () => {
    const { stop } = play();
    expect(contexts).toBe(0);
    expect(oscillators).toBe(0);
    stop();
  });
  it('plays one bell per lantern when the toggle was turned on', () => {
    window.localStorage.setItem(SOUND_KEY, 'on');
    const { stop, root } = play();
    expect(root.querySelector('#sound-toggle')!.getAttribute('aria-checked')).toBe('true');
    expect(contexts).toBe(1);
    expect(oscillators).toBeGreaterThan(0);
    expect(oscillators % 3).toBe(0);
    stop();
  });
  it('plays nothing under reduced motion, even when the toggle is on, and hides the switch', () => {
    reduced = true;
    window.localStorage.setItem(SOUND_KEY, 'on');
    const { stop, root } = play();
    expect(contexts).toBe(0);
    expect(oscillators).toBe(0);
    expect((root.querySelector('#sound-toggle') as HTMLElement).hidden).toBe(true);
    stop();
  });
  it('keeps the choice: clicking the switch turns it on and off and writes localStorage', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const stop = mountChurchyard(root, real, false, new URLSearchParams(''));
    const toggle = root.querySelector<HTMLButtonElement>('#sound-toggle')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    toggle.click();
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(window.localStorage.getItem(SOUND_KEY)).toBe('on');
    expect(contexts).toBe(1);
    expect(oscillators).toBe(0);
    toggle.click();
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(window.localStorage.getItem(SOUND_KEY)).toBe('off');
    stop();
  });
});
