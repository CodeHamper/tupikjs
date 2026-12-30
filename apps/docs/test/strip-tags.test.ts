import { describe, expect, it } from 'vitest';
import { stripTags } from './strip-tags.js';

describe('stripTags (test helper)', () => {
  it('keeps the text of the markup used in the content', () => {
    expect(stripTags('Install <code>@tupik/core</code> and <strong>run</strong> it')).toBe('Install @tupik/core and run it');
    expect(stripTags('<a href="/docs/" rel="noopener">Docs</a>')).toBe('Docs');
    expect(stripTags('no markup')).toBe('no markup');
    expect(stripTags('')).toBe('');
  });

  it('treats the edge cases as /<[^>]+>/g did, case by case', () => {
    const cases: readonly (readonly [string, string])[] = [
      ['a <> b', 'a <> b'],
      ['a < b', 'a < b'],
      ['1 < 2 > 0', '1  0'],
      ['<<b>x</b>', 'x'],
      ['tail <open', 'tail <open'],
      ['><', '><'],
      ['<b>x</b><i>y</i>', 'xy'],
      ['a <b\n>c', 'a c'],
    ];
    for (const [value, text] of cases) expect(stripTags(value), value).toBe(text);
  });
});
