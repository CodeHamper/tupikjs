import { describe, expect, it } from 'vitest';
import { axisOf, isOutdated, roundScale, scaleMax, sharePercent, sharesUnder, timesAsMuch } from '../src/lib/benchmark-charts.js';

const NOT_MEASUREMENTS = [Number.NaN, Number.POSITIVE_INFINITY, -1];

describe('bar geometry', () => {
  it('draws from zero: half of the value is half of the bar', () => {
    expect(sharePercent(0, 200)).toBe(0);
    expect(sharePercent(100, 200)).toBe(50);
    expect(sharePercent(200, 200)).toBe(100);
    expect(sharePercent(1, 3)).toBe(33.3);
  });

  it('keeps the proportion between two bars on any scale', () => {
    for (const max of [774, 7509, 1_849_974]) {
      expect(sharePercent(max / 2, max) / sharePercent(max / 4, max)).toBeCloseTo(2, 1);
    }
  });

  it('refuses a bar that would leave the scale or that measures nothing', () => {
    expect(() => sharePercent(201, 200)).toThrow(/does not fit/);
    expect(() => sharePercent(0, 0)).toThrow(/maximum above zero/);
    for (const value of NOT_MEASUREMENTS) {
      expect(() => sharePercent(value, 200), String(value)).toThrow(RangeError);
      expect(() => sharePercent(1, value), String(value)).toThrow(RangeError);
    }
  });

  it('ends the scale at the highest range, so no range line leaves the chart', () => {
    expect(scaleMax([{ value: 3 }, { value: 9 }])).toBe(9);
    expect(scaleMax([{ value: 7, range: { min: 6, max: 12 } }, { value: 9 }])).toBe(12);
    expect(() => scaleMax([])).toThrow(/at least one row/);
  });
});

describe('axis', () => {
  it('marks the scale from zero to its end, each mark at its own place', () => {
    expect(axisOf(200, 50).ticks).toEqual([0, 25, 50, 75, 100].map((at) => ({ value: at * 2, at })));
    expect(() => axisOf(200, 60)).toThrow(/whole number of steps/);
    expect(() => axisOf(200, 0)).toThrow(RangeError);
  });

  it('ends on a round number that holds the highest value, with few marks', () => {
    expect(roundScale(6819)).toMatchObject({ max: 8000 });
    expect(roundScale(76_641)).toMatchObject({ max: 80_000 });
    expect(roundScale(1_849_974)).toMatchObject({ max: 2_000_000 });
    for (let highest = 1; highest < 20_000; highest += 13) {
      const { max, ticks } = roundScale(highest);
      expect(max, String(highest)).toBeGreaterThanOrEqual(highest);
      expect(highest / max, String(highest)).toBeGreaterThan(0.5);
      expect(ticks.length, String(highest)).toBeGreaterThanOrEqual(3);
      expect(ticks.length, String(highest)).toBeLessThanOrEqual(6);
      expect(ticks.at(-1)).toEqual({ value: max, at: 100 });
    }
    for (const value of [0, ...NOT_MEASUREMENTS]) expect(() => roundScale(value), String(value)).toThrow(RangeError);
  });
});

describe('comparisons', () => {
  it('gives a ceiling the share is really under', () => {
    expect(sharesUnder(82.9, 1e9 / 28_300)).toBe(0.3); // 0.2346
    expect(sharesUnder(1, 1000)).toBe(0.2); // exactly 0.1 is not under 0.1
    expect(() => sharesUnder(1, 0)).toThrow(/compared with zero/);
  });

  it('cuts the ratio to one decimal and never rounds it up', () => {
    expect(timesAsMuch(3062, 774)).toBe(3.9); // 3.956
    expect(timesAsMuch(1999, 1000)).toBe(1.9);
    expect(timesAsMuch(23, 10)).toBe(2.3); // 2.3 * 10 is 22.999… in floating point
    expect(timesAsMuch(500, 1000)).toBe(0.5);
  });

  it('is never above the exact ratio', () => {
    for (let larger = 1; larger < 5000; larger += 37) {
      const ratio = timesAsMuch(larger, 774);
      expect(ratio).toBeLessThanOrEqual(larger / 774);
      expect(larger / 774 - ratio).toBeLessThan(0.1 + 1e-9);
    }
  });

  it('refuses to divide by zero or by something that is not a measurement', () => {
    expect(() => timesAsMuch(1, 0)).toThrow(/compared with zero/);
    for (const value of NOT_MEASUREMENTS) {
      expect(() => timesAsMuch(value, 1)).toThrow(RangeError);
      expect(() => timesAsMuch(1, value)).toThrow(RangeError);
    }
  });

  it('calls numbers of any other version outdated', () => {
    expect(isOutdated('1.15.0', '1.15.0')).toBe(false);
    expect(isOutdated('1.12.0', '1.15.0')).toBe(true);
  });
});
