import { describe, expect, it } from 'vitest';
import { normalizeData, parseNumber, parseValues, totalOf } from '../src/lib/data.js';

describe('parseNumber', () => {
  it('reads the common table formats', () => {
    expect(parseNumber('1.234,56')).toBe(1234.56);
    expect(parseNumber('1,234.56')).toBe(1234.56);
    expect(parseNumber('R$ 120')).toBe(120);
    expect(parseNumber('45%')).toBe(45);
    expect(parseNumber('-3')).toBe(-3);
    expect(parseNumber('−7,5')).toBe(-7.5);
    expect(parseNumber('1 200')).toBe(1200);
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber('2.5')).toBe(2.5);
  });

  it('returns null for empty or non-numeric text', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('—')).toBeNull();
    expect(parseNumber('n/a')).toBeNull();
    expect(parseNumber('...')).toBeNull();
  });
});

describe('normalizeData', () => {
  it('accepts series with names and values', () => {
    const data = normalizeData({ labels: ['Jan', 'Feb'], series: [{ name: 'Revenue', values: [10, 20] }] });
    expect(data).toEqual({ labels: ['Jan', 'Feb'], series: [{ name: 'Revenue', values: [10, 20] }] });
  });

  it('accepts the shorthand with a single values list', () => {
    expect(normalizeData({ labels: ['a', 'b'], values: [1, 2] }).series).toEqual([{ name: '', values: [1, 2] }]);
  });

  it('pads short series with null and fills missing labels with numbers', () => {
    const data = normalizeData({ labels: ['a'], series: [{ name: 'x', values: [1, 2, 3] }, { name: 'y', values: [4] }] });
    expect(data.labels).toEqual(['a', '2', '3']);
    expect(data.series[1]?.values).toEqual([4, null, null]);
  });

  it('turns numeric strings into numbers and drops junk to null', () => {
    const data = normalizeData({ labels: ['a', 'b', 'c'], values: ['3', 'oops', Number.NaN] });
    expect(data.series[0]?.values).toEqual([3, null, null]);
  });

  it('returns empty data for anything that is not an object', () => {
    expect(normalizeData(null)).toEqual({ labels: [], series: [] });
    expect(normalizeData('nope')).toEqual({ labels: [], series: [] });
  });

  it('keeps optional series type, axis and dash and ignores invalid values', () => {
    const data = normalizeData({
      labels: ['a'],
      series: [
        { name: 'Rate', values: [1], type: 'line', axis: 'right', dash: true },
        { name: 'Share', values: [2], type: 'area', axis: 'left', dash: 'dotted' },
        { name: 'Bad', values: [3], type: 'pie', axis: 'middle', dash: 'solid' },
      ],
    });
    expect(data.series[0]).toEqual({ name: 'Rate', values: [1], type: 'line', axis: 'right', dash: 'dashed' });
    expect(data.series[1]).toEqual({ name: 'Share', values: [2], type: 'area', axis: 'left', dash: 'dotted' });
    expect(data.series[2]).toEqual({ name: 'Bad', values: [3] });
    expect(Object.hasOwn(data.series[2], 'type')).toBe(false);
  });
});

describe('parseValues and totalOf', () => {
  it('reads a comma list into one series with index labels', () => {
    expect(parseValues('3, 5,8')).toEqual({ labels: ['1', '2', '3'], series: [{ name: '', values: [3, 5, 8] }] });
    expect(parseValues('12 18.5 15')).toEqual({ labels: ['1', '2', '3'], series: [{ name: '', values: [12, 18.5, 15] }] });
  });

  it('adds only positive values', () => {
    expect(totalOf([1, null, -4, 2.5, 0])).toBe(3.5);
  });
});
