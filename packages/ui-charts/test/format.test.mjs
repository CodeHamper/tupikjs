import { describe, expect, it } from 'vitest';
import { createAxisFormatter, createLabelFormatter, createNumberFormatter, isDateLabels, resolveLocale, tickDigits } from '../src/lib/format.js';

describe('createNumberFormatter', () => {
  it('formats plain numbers with the document locale', () => {
    expect(createNumberFormatter('en', { format: 'number', currency: 'USD' })(1234.5)).toBe('1,234.5');
    expect(createNumberFormatter('pt-BR', { format: 'number', currency: 'BRL' })(1234.5)).toBe('1.234,5');
  });

  it('formats compact, percent and currency values', () => {
    expect(createNumberFormatter('en', { format: 'compact', currency: 'USD' })(12500)).toBe('12.5K');
    expect(createNumberFormatter('en', { format: 'percent', currency: 'USD' })(0.42)).toBe('42%');
    expect(createNumberFormatter('pt-BR', { format: 'currency', currency: 'BRL' })(1500)).toContain('1.500,00');
  });

  it('respects an explicit digit count', () => {
    expect(createNumberFormatter('en', { format: 'number', currency: 'USD', digits: 0 })(2.6)).toBe('3');
  });

  it('falls back to English for an invalid locale tag', () => {
    expect(resolveLocale('not a locale!!')).toBe('en');
    expect(resolveLocale(undefined)).toBe('en');
    expect(createNumberFormatter('zz-invalid-tag-$$', { format: 'number', currency: 'USD' })(1)).toBe('1');
  });

  it('falls back when the currency code is invalid', () => {
    expect(createNumberFormatter('en', { format: 'currency', currency: 'X' })(3)).toBe('3');
  });
});

describe('axis formatting', () => {
  it('derives decimals from the tick step', () => {
    expect(tickDigits(20)).toBe(0);
    expect(tickDigits(0.5)).toBe(1);
    expect(tickDigits(0.25)).toBe(2);
    expect(createAxisFormatter('en', { format: 'number', currency: 'USD' })(0.5, 0.5)).toBe('0.5');
    expect(createAxisFormatter('en', { format: 'number', currency: 'USD' })(40, 20)).toBe('40');
  });
});

describe('date labels', () => {
  it('detects ISO month and day labels', () => {
    expect(isDateLabels(['2026-01', '2026-02-14'])).toBe(true);
    expect(isDateLabels(['Jan', 'Feb'])).toBe(false);
    expect(isDateLabels([])).toBe(false);
  });

  it('shortens dates for axes and writes them out in the tooltip', () => {
    const short = createLabelFormatter('en', ['2026-11-12'], false);
    const long = createLabelFormatter('en', ['2026-11-12'], true);
    expect(short('2026-11-12')).toBe('Nov 12');
    expect(long('2026-11-12')).toBe('November 12, 2026');
  });

  it('uses the document language for month names', () => {
    expect(createLabelFormatter('pt-BR', ['2026-03'], false)('2026-03')).toMatch(/mar/);
  });

  it('adds the year to month ticks only when the labels cross years', () => {
    expect(createLabelFormatter('en', ['2026-01', '2026-02'], false)('2026-01')).toBe('Jan');
    expect(createLabelFormatter('en', ['2025-12', '2026-01'], false)('2026-01')).toBe('Jan 26');
  });

  it('leaves plain labels alone', () => {
    expect(createLabelFormatter('en', ['Mon', 'Tue'], false)('Mon')).toBe('Mon');
  });
});
