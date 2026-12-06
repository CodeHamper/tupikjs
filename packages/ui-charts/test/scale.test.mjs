import { describe, expect, it } from 'vitest';
import { categoryPositions, domainOf, labelEvery, linearScale, nearestIndex, niceTicks } from '../src/lib/scale.js';

describe('niceTicks', () => {
  it('covers 0..100 with round steps', () => {
    const t = niceTicks(0, 100, 5);
    expect(t.step).toBe(20);
    expect(t.ticks).toEqual([0, 20, 40, 60, 80, 100]);
    expect([t.min, t.max]).toEqual([0, 100]);
  });

  it('covers negative domains and includes the zero tick', () => {
    const t = niceTicks(-30, 70, 5);
    expect(t.ticks).toContain(0);
    expect(t.min).toBeLessThanOrEqual(-30);
    expect(t.max).toBeGreaterThanOrEqual(70);
    expect(t.ticks.every((v, i, a) => i === 0 || v > a[i - 1])).toBe(true);
  });

  it('keeps tick values free of floating point noise', () => {
    const t = niceTicks(0, 1, 6);
    expect(t.ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });

  it('expands a flat domain instead of dividing by zero', () => {
    const t = niceTicks(5, 5, 4);
    expect(t.min).toBeLessThan(5);
    expect(t.max).toBeGreaterThan(5);
    const zero = niceTicks(0, 0, 4);
    expect(zero.max).toBeGreaterThan(0);
  });

  it('falls back to [0, 1] for non-finite input', () => {
    const t = niceTicks(Number.NaN, Number.POSITIVE_INFINITY, 5);
    expect([t.min, t.max]).toEqual([0, 1]);
  });
});

describe('domainOf', () => {
  it('ignores null and includes zero for bars and areas', () => {
    expect(domainOf([10, null, 30], true)).toEqual([0, 30]);
    expect(domainOf([10, null, 30], false)).toEqual([10, 30]);
  });

  it('handles negative values', () => {
    expect(domainOf([-5, 3, -12], true)).toEqual([-12, 3]);
    expect(domainOf([-5, -2], false)).toEqual([-5, -2]);
  });

  it('returns [0, 1] for empty data', () => {
    expect(domainOf([], true)).toEqual([0, 1]);
    expect(domainOf([null, null], false)).toEqual([0, 1]);
  });
});

describe('linearScale and positions', () => {
  it('maps the domain onto an inverted pixel range (y axis)', () => {
    const y = linearScale([0, 100], [200, 0]);
    expect(y(0)).toBe(200);
    expect(y(100)).toBe(0);
    expect(y(50)).toBe(100);
  });

  it('centers the midpoint when the domain has no span', () => {
    expect(linearScale([7, 7], [0, 10])(7)).toBe(5);
  });

  it('places category centers in bands and edges across the width', () => {
    expect(categoryPositions(2, 0, 100, 'center')).toEqual([25, 75]);
    expect(categoryPositions(3, 0, 100, 'edge')).toEqual([0, 50, 100]);
    expect(categoryPositions(1, 0, 100, 'edge')).toEqual([50]);
    expect(categoryPositions(0, 0, 100, 'center')).toEqual([]);
  });

  it('finds the nearest position and returns -1 when empty', () => {
    expect(nearestIndex([10, 50, 90], 58)).toBe(1);
    expect(nearestIndex([], 5)).toBe(-1);
  });

  it('skips labels that would overlap', () => {
    expect(labelEvery(40, 60)).toBe(1);
    expect(labelEvery(120, 30)).toBe(4);
    expect(labelEvery(10, 0)).toBeGreaterThanOrEqual(1);
  });
});
