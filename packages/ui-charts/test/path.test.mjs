import { describe, expect, it } from 'vitest';
import { areaPath, arcLine, arcPath, linePath, runs } from '../src/lib/path.js';

const P = (x, y) => ({ x, y });

describe('linePath', () => {
  it('draws only a move for a single point', () => {
    expect(linePath([P(10, 20)], 'smooth')).toBe('M10 20');
  });

  it('draws one cubic segment for two points that ends on the second point', () => {
    const d = linePath([P(0, 0), P(100, 50)], 'smooth');
    expect(d.startsWith('M0 0C')).toBe(true);
    expect(d.endsWith('100 50')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(1);
  });

  it('keeps straight segments for the linear curve', () => {
    expect(linePath([P(0, 0), P(10, 5), P(20, 0)], 'linear')).toBe('M0 0L10 5L20 0');
  });

  it('does not overshoot between local extremes (monotone curve)', () => {
    const d = linePath([P(0, 0), P(50, 100), P(100, 0)], 'smooth');
    const ys = [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]));
    expect(Math.max(...ys)).toBeLessThanOrEqual(100.01);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.01);
  });

  it('breaks the line at null values', () => {
    const d = linePath([P(0, 0), null, P(10, 10), P(20, 20)], 'linear');
    expect(d).toBe('M0 0M10 10L20 20');
  });

  it('returns an empty string without points', () => {
    expect(linePath([], 'smooth')).toBe('');
    expect(runs([null, null])).toEqual([]);
  });
});

describe('areaPath', () => {
  it('closes the area back along the baseline', () => {
    const d = areaPath([P(0, 10), P(10, 10)], [P(0, 100), P(10, 100)], 'linear');
    expect(d).toBe('M0 10L10 10L10 100L0 100Z');
  });

  it('skips points where either edge is missing', () => {
    expect(areaPath([P(0, 10), null], [P(0, 100), P(10, 100)], 'linear')).toBe('M0 10L0 100Z');
    expect(areaPath([P(0, 10), P(10, 10)], [P(0, 100), null], 'linear')).toBe('M0 10L0 100Z');
  });
});

describe('arcPath', () => {
  it('draws a closed donut slice with a larger arc flag past half a turn', () => {
    const d = arcPath(50, 50, 40, 20, -Math.PI / 2, Math.PI / 2);
    expect(d.endsWith('Z')).toBe(true);
    expect(d).toContain('A40 40 0 0 1');
    expect(d).toContain('A20 20 0 0 0');
    const big = arcPath(50, 50, 40, 20, -Math.PI / 2, Math.PI);
    expect(big).toContain('A40 40 0 1 1');
  });

  it('draws a pie slice to the centre when inner radius is zero', () => {
    const d = arcPath(50, 50, 40, 0, 0, Math.PI / 2);
    expect(d.endsWith('L50 50Z')).toBe(true);
  });

  it('splits a full ring into two arcs', () => {
    const d = arcPath(50, 50, 40, 20, 0, Math.PI * 2);
    expect(d.match(/M/g)).toHaveLength(2);
  });

  it('returns nothing for empty spans', () => {
    expect(arcPath(50, 50, 40, 20, 1, 1)).toBe('');
    expect(arcLine(50, 50, 40, 0, 0)).toBe('');
  });

  it('draws a gauge centre line from left to right over the top', () => {
    const d = arcLine(100, 100, 50, -Math.PI, 0);
    expect(d).toBe('M50 100A50 50 0 0 1 150 100');
  });
});
