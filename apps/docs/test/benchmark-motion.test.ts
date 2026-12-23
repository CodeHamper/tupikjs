import { describe, expect, it } from 'vitest';
import { BENCHMARK_MOTION_SCRIPT } from '../src/lib/benchmark-motion.js';

type Listener = () => void;

/** The few DOM features the script uses, enough to run it without a browser. */
class Element {
  readonly attributes = new Map<string, string>();
  readonly listeners = new Map<string, Listener>();
  readonly runs: { duration: number; easing: string; canceled: boolean }[] = [];
  hidden = true;
  textContent = '';
  value = '';
  constructor(readonly top = 0, attributes: Readonly<Record<string, string>> = {}) {
    for (const [name, value] of Object.entries(attributes)) this.attributes.set(name, value);
  }
  getAttribute = (name: string) => this.attributes.get(name) ?? null;
  hasAttribute = (name: string) => this.attributes.has(name);
  setAttribute = (name: string, value: string) => void this.attributes.set(name, value);
  removeAttribute = (name: string) => void this.attributes.delete(name);
  addEventListener = (type: string, run: Listener) => void this.listeners.set(type, run);
  getBoundingClientRect = () => ({ top: this.top });
  animate = (_frames: unknown, options: { duration: number; easing: string }) => {
    const run = { ...options, canceled: false };
    this.runs.push(run);
    return { cancel: () => void (run.canceled = true) };
  };
}

function page({ reduced = false } = {}) {
  const media = { matches: reduced, change: (() => undefined) as Listener, addEventListener: (_: string, run: Listener) => void (media.change = run) };
  const bars = [
    new Element(0, { 'data-cold': '783', 'data-cached': '747' }),
    new Element(0, { 'data-cold': '6819', 'data-cached': '4984' }),
  ];
  const clock = new Element();
  const button = Object.assign(new Element(), { querySelector: () => clock });
  const checked = Object.assign(new Element(), { value: 'cold' });
  const race = Object.assign(new Element(100, { 'data-reveal': '' }), {
    querySelector: (selector: string) => (selector === 'input:checked' ? checked : button),
    querySelectorAll: () => bars,
  });
  const below = new Element(2000, { 'data-reveal': '' });
  const root = {
    querySelector: (selector: string) => (selector === '[data-race]' ? race : null),
    querySelectorAll: () => [race, below],
  };
  const document = { querySelector: (selector: string) => (selector === '[data-bench]' ? root : null), documentElement: new Element(0, { 'data-lang': 'pt-BR' }) };
  let seen: (entries: readonly unknown[]) => void = () => undefined;
  class IntersectionObserver {
    constructor(run: typeof seen) { seen = run; }
    observe = () => undefined;
    unobserve = () => undefined;
  }
  const window = { matchMedia: () => media, IntersectionObserver, innerHeight: 800 };
  const time = { now: 0, frame: (() => undefined) as Listener };
  new Function('window', 'document', 'IntersectionObserver', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', BENCHMARK_MOTION_SCRIPT)(
    window, document, IntersectionObserver, { now: () => time.now }, (run: Listener) => void (time.frame = run), () => undefined, () => ({ transform: 'none' }),
  );
  const at = (now: number) => { time.now = now; time.frame(); };
  return { media, bars, clock, button, checked, race, below, at, enter: (target: Element) => seen([{ isIntersecting: true, target, boundingClientRect: { top: 700 } }]) };
}

const click = (element: Element, type = 'click') => element.listeners.get(type)?.();

describe('motion of the benchmarks page', () => {
  it('holds back only the charts below the screen, and shows each one when it comes into view', () => {
    const { race, below, enter } = page();
    expect(race.getAttribute('data-reveal')).toBe('');
    expect(below.getAttribute('data-reveal')).toBe('wait');
    enter(below);
    expect(below.getAttribute('data-reveal')).toBe('in');
  });

  it('holds nothing back and offers no replay with reduced motion, also when it is turned on later', () => {
    const still = page({ reduced: true });
    expect(still.below.getAttribute('data-reveal')).toBe('');
    expect(still.button.hidden).toBe(true);
    const later = page();
    expect(later.button.hidden).toBe(false);
    click(later.button);
    later.media.matches = true;
    later.media.change();
    expect(later.button.hidden).toBe(true);
    expect(later.race.hasAttribute('data-playing')).toBe(false);
  });

  it('replays each bar for the milliseconds its build took, at a constant speed', () => {
    const { bars, button, clock, race, checked, at } = page();
    click(button);
    expect(bars.map((bar) => bar.runs[0])).toMatchObject([{ duration: 783, easing: 'linear' }, { duration: 6819, easing: 'linear' }]);
    at(2000);
    expect(clock.textContent).toBe('2,0 s');
    at(6900);
    expect(race.hasAttribute('data-playing')).toBe(false);
    expect(clock.textContent).toBe('');
    checked.value = 'cached';
    click(button);
    expect(bars.map((bar) => bar.runs[1]?.duration)).toEqual([747, 4984]);
  });

  it('stops with the same button and when the other build is chosen', () => {
    for (const stop of ['button', 'switch'] as const) {
      const { bars, button, race } = page();
      click(button);
      if (stop === 'button') click(button);
      else click(race, 'change');
      expect(race.hasAttribute('data-playing'), stop).toBe(false);
      expect(bars.every((bar) => bar.runs[0]?.canceled), stop).toBe(true);
    }
  });
});
