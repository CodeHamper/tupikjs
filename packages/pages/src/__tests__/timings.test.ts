import { describe, expect, it } from 'vitest';
import { tupikPages } from '../vite.js';
import { PhaseTimer, formatMs, formatTimings } from '../timings.js';

/** A clock the test moves by hand: each `advance` is the time that passes between two stages. */
function manualClock() {
  let now = 0;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

describe('PhaseTimer', () => {
  it('measures each stage from the previous stage to its end, in start order', () => {
    const clock = manualClock();
    const timer = new PhaseTimer(clock.now);
    timer.stage('client');
    clock.advance(120);
    timer.stage('server');
    clock.advance(30);
    timer.stage();
    clock.advance(999);
    expect(timer.phases()).toEqual([
      { name: 'client', ms: 120 },
      { name: 'server', ms: 30 },
    ]);
  });

  it('ends a running stage when phases are read', () => {
    const clock = manualClock();
    const timer = new PhaseTimer(clock.now);
    timer.stage('prerender.render');
    clock.advance(45);
    expect(timer.phases()).toEqual([{ name: 'prerender.render', ms: 45 }]);
  });

  it('keeps a repeated phase as a separate entry with its own time', () => {
    const clock = manualClock();
    const timer = new PhaseTimer(clock.now);
    timer.stage('prerender.import');
    clock.advance(10);
    timer.stage('prerender.import');
    clock.advance(20);
    timer.stage();
    expect(timer.phases()).toEqual([
      { name: 'prerender.import', ms: 10 },
      { name: 'prerender.import', ms: 20 },
    ]);
  });

  it('records nothing without a stage', () => {
    const timer = new PhaseTimer(manualClock().now);
    timer.stage();
    expect(timer.phases()).toEqual([]);
  });
});

describe('formatMs', () => {
  it('prints milliseconds below a second and seconds with two decimals from there', () => {
    expect(formatMs(0)).toBe('0 ms');
    expect(formatMs(249.6)).toBe('250 ms');
    expect(formatMs(999)).toBe('999 ms');
    expect(formatMs(1000)).toBe('1.00 s');
    expect(formatMs(12500)).toBe('12.50 s');
  });
});

describe('formatTimings', () => {
  it('prints the total, then each phase, with the steps of a phase in parentheses', () => {
    const line = formatTimings([
      { name: 'client', ms: 1200 },
      { name: 'server', ms: 800 },
      { name: 'prerender.import', ms: 100 },
      { name: 'prerender.render', ms: 2900 },
      { name: 'prerender.write', ms: 200 },
      { name: 'prerender.audit', ms: 100 },
    ]);
    expect(line).toBe(
      'tupik-pages: timings (total 5.30 s): client 1.20 s, server 800 ms, prerender 3.30 s (import 100 ms, render 2.90 s, write 200 ms, audit 100 ms)',
    );
  });

  it('prints a phase without steps alone, and a total of zero for no phases', () => {
    expect(formatTimings([{ name: 'client', ms: 40 }])).toBe('tupik-pages: timings (total 40 ms): client 40 ms');
    expect(formatTimings([])).toBe('tupik-pages: timings (total 0 ms): ');
  });

  it('sums a repeated phase and keeps the groups in the order they started', () => {
    const line = formatTimings([
      { name: 'prerender.import', ms: 100 },
      { name: 'prerender.render', ms: 300 },
      { name: 'prerender.import', ms: 50 },
    ]);
    expect(line).toBe('tupik-pages: timings (total 450 ms): prerender 450 ms (import 150 ms, render 300 ms)');
  });
});

describe('tupikPages({ timings })', () => {
  it('accepts true and false, and leaves the option out by default', () => {
    expect(() => tupikPages({ timings: true })).not.toThrow();
    expect(() => tupikPages({ timings: false })).not.toThrow();
    expect(() => tupikPages({})).not.toThrow();
  });

  it('refuses a value that is not a boolean, and names the option', () => {
    expect(() => tupikPages({ timings: 'yes' as never })).toThrow('tupik-pages: `timings` must be true or false');
    expect(() => tupikPages({ timings: 1 as never })).toThrow('tupik-pages: `timings` must be true or false');
  });
});
