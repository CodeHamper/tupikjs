import { describe, expect, it } from 'vitest';
import { LANG_QUERY_PARAM, LANG_STORAGE_KEY } from '@site-data/i18n';
import { GLOBAL_HEAD } from '@site-lib/head';
import { scriptString } from '@site-lib/inline-script';

const evaluate = (literal: string): unknown => new Function(`return ${literal}`)();

describe('scriptString', () => {
  it('leaves a plain value as JSON.stringify writes it', () => {
    for (const value of ['tupik-lang', 'lang', '', 'a "quoted" \\ value\n', 'é > &']) expect(scriptString(value)).toBe(JSON.stringify(value));
  });

  it('escapes what could end the script or break the literal, and keeps the value', () => {
    const hostile = '</script><script>alert(1)</script><!--\u2028\u2029"';
    const literal = scriptString(hostile);
    expect(literal).not.toMatch(/[<\u2028\u2029]/);
    expect(literal).toContain('\\u003c/script>');
    expect(literal).toContain('\\u2028\\u2029');
    expect(evaluate(literal)).toBe(hostile);
  });

  it('gives the language script its storage key and query parameter', () => {
    const [script] = GLOBAL_HEAD.scripts ?? [];
    const inline = script !== undefined && 'inline' in script ? script.inline : '';
    expect(inline.startsWith('(function(){var key="tupik-lang";var param="lang";var root=')).toBe(true);
    expect([LANG_STORAGE_KEY, LANG_QUERY_PARAM]).toEqual(['tupik-lang', 'lang']);
  });
});
