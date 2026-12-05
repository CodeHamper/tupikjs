import { describe, expect, it } from 'vitest';
import { barSlot, stackOffsets } from '../src/lib/stack.js';

describe('stackOffsets', () => {
  it('stacks positive values upward', () => {
    const out = stackOffsets([[1, 2], [3, 4]]);
    expect(out[1]).toEqual([
      { y0: 1, y1: 4 },
      { y0: 2, y1: 6 },
    ]);
  });

  it('stacks negative values downward, separately from positives', () => {
    const out = stackOffsets([[5], [-2], [3], [-4]]);
    expect(out.map((row) => row[0])).toEqual([
      { y0: 0, y1: 5 },
      { y0: 0, y1: -2 },
      { y0: 5, y1: 8 },
      { y0: -2, y1: -6 },
    ]);
  });

  it('keeps nulls as gaps and does not add them to the stack', () => {
    const out = stackOffsets([[null, 2], [4, 1]]);
    expect(out[0]?.[0]).toBeNull();
    expect(out[1]?.[0]).toEqual({ y0: 0, y1: 4 });
    expect(out[1]?.[1]).toEqual({ y0: 2, y1: 3 });
  });

  it('returns an empty list for no series', () => {
    expect(stackOffsets([])).toEqual([]);
  });
});

describe('barSlot', () => {
  it('splits the band between grouped series and leaves a gap', () => {
    const slot = barSlot(100, 2, false);
    expect(slot.width).toBeCloseTo(36);
    expect(slot.start).toBeCloseTo(14);
    expect(slot.offset(1)).toBeCloseTo(50);
  });

  it('uses the whole group width when stacked', () => {
    const slot = barSlot(100, 3, true);
    expect(slot.width).toBeCloseTo(72);
    expect(slot.offset(2)).toBeCloseTo(14);
  });
});
