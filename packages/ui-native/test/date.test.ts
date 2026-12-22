import { describe, expect, it, vi } from 'vitest';
import { addDays, addMonths, clampDate, formatDate, isIsoDate, monthGrid, todayIso, weekday } from '../src/date.js';

describe('dates', () => {
  it('accepts only real days', () => {
    expect(isIsoDate('2026-12-22')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    for (const bad of ['2026-02-29', '2026-13-01', '2026-1-2', '2026-12-22T00:00', '', 'today']) expect(isIsoDate(bad), bad).toBe(false);
  });

  it('moves days and months across the year, keeping the last day of a short month', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2026-12-22', 1)).toBe('2027-01-22');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('keeps a day inside the limits', () => {
    expect(clampDate('2026-01-01', '2026-02-01', '2026-03-01')).toBe('2026-02-01');
    expect(clampDate('2026-04-01', '2026-02-01', '2026-03-01')).toBe('2026-03-01');
    expect(clampDate('2026-04-01')).toBe('2026-04-01');
  });

  it('lays the month out in weeks from the chosen first day', () => {
    // 2026-12-01 is a Tuesday.
    expect(weekday('2026-12-01')).toBe(2);
    const sunday = monthGrid('2026-12-22');
    expect(sunday[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(monthGrid('2026-12-22', 1)[0]?.[1]).toBe('2026-12-01');
    for (const week of sunday) expect(week).toHaveLength(7);
    expect(sunday.flat().filter(Boolean)).toHaveLength(31);
    // February 2026 starts on a Sunday and fits in four weeks.
    expect(monthGrid('2026-02-10')).toHaveLength(4);
  });

  it('reads today in the time zone of the person', () => {
    const late = new Date('2026-12-23T01:30:00Z');
    vi.spyOn(late, 'getTimezoneOffset').mockReturnValue(180);
    expect(todayIso(late)).toBe('2026-12-22');
  });

  it('formats in the locale, and falls back to the ISO text when Intl cannot', () => {
    expect(formatDate('2026-12-22', 'pt-BR', { dateStyle: 'long' })).toBe('22 de dezembro de 2026');
    expect(formatDate('2026-12-22', 'not a locale', { dateStyle: 'long' })).toBe('2026-12-22');
    vi.stubGlobal('Intl', undefined);
    expect(formatDate('2026-12-22', 'en-US', { dateStyle: 'long' })).toBe('2026-12-22');
    vi.unstubAllGlobals();
  });

  it('builds one formatter for each locale and format', () => {
    const build = vi.spyOn(Intl, 'DateTimeFormat');
    const texts = ['2026-12-22', '2026-12-23', '2026-12-22'].map((day) => formatDate(day, 'en-GB', { day: 'numeric', month: 'long' }));
    expect(texts).toEqual(['22 December', '23 December', '22 December']);
    expect(build).toHaveBeenCalledOnce();
  });
});
