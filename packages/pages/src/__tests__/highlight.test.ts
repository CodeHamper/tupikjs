import { describe, expect, it } from 'vitest';
import { canHighlight, highlight, HIGHLIGHT_LANGUAGES } from '../highlight.js';
import { LANGUAGES } from '../highlight/languages.js';
import { renderMarkdown } from '../markdown.js';
import { escapeHtml } from '../render.js';

const SPAN = /<span class="tok-[a-z]+">|<\/span>/g;
const tokens = (html: string, kind: string): string[] =>
  [...html.matchAll(new RegExp(`<span class="tok-${kind}">([^<]*)</span>`, 'g'))].map((match) => match[1] as string);

describe('highlight', () => {
  it('colors Rust: keywords, types, macros, attributes, lifetimes, strings and comments', () => {
    const html = highlight('#[derive(Debug)]\nfn main<\'a>(v: &\'a str) -> Option<String> {\n    println!("{v}"); // done\n    None\n}', 'rust');
    expect(tokens(html, 'keyword')).toEqual(['fn']);
    expect(tokens(html, 'function')).toEqual([]);
    expect(tokens(html, 'macro')).toEqual(['println']);
    expect(tokens(html, 'attribute')).toEqual(['#[derive(Debug)]', '&#39;a', '&#39;a']);
    expect(tokens(html, 'type')).toEqual(['str', 'Option', 'String']);
    expect(tokens(html, 'constant')).toEqual(['None']);
    expect(tokens(html, 'string')).toEqual(['&#34;{v}&#34;']);
    expect(tokens(html, 'comment')).toEqual(['// done']);
  });

  it('colors TypeScript, Bash, TOML and JSON', () => {
    expect(tokens(highlight('const n: number = add(1, 2);', 'ts'), 'function')).toEqual(['add']);
    expect(tokens(highlight('cargo run --release # go', 'bash'), 'attribute')).toEqual(['--release']);
    expect(tokens(highlight('[package]\nname = "x"\ndeps = { serde = "1" }', 'toml'), 'attribute')).toEqual(['name', 'deps', 'serde']);
    expect(tokens(highlight('{ "a": [1, true, null] }', 'json'), 'constant')).toEqual(['true', 'null']);
    expect(tokens(highlight('SELECT id FROM users WHERE id = 1', 'sql'), 'keyword')).toEqual(['SELECT', 'FROM', 'WHERE']);
  });

  it('knows aliases and leaves an unknown language escaped, with no spans', () => {
    expect(canHighlight('rs') && canHighlight('TypeScript') && canHighlight('sh')).toBe(true);
    expect(canHighlight('cobol')).toBe(false);
    expect(highlight('<b>"x"</b>', 'cobol')).toBe('&#60;b&#62;&#34;x&#34;&#60;/b&#62;');
    expect(HIGHLIGHT_LANGUAGES).toContain('rust');
  });

  it('never changes the code: without the spans the output is the escaped code, in every language', () => {
    const samples = ['<script>alert(1)</script>', '"unclosed \' ` /* <!-- #[ r#" ${ @x', 'a b\u0000c & &amp; </span>', '\'\\\'\'"\\"', '1e5 0x1F 2_000u8 1..2'];
    for (const language of HIGHLIGHT_LANGUAGES) {
      for (const sample of samples) expect(highlight(sample, language).replace(SPAN, '')).toBe(escapeHtml(sample));
    }
  });

  it('has no capturing group in a rule, so tokens map to the right kind', () => {
    for (const language of Object.values(LANGUAGES)) {
      for (const [, source] of language.rules) expect(new RegExp(`${source}|`).exec('')?.length).toBe(1);
    }
  });

  it('marks a call past any whitespace before the parenthesis, as \\s reads it', () => {
    expect(tokens(highlight('add \t\n\r\v\f\u00a0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000\ufeff(1, 2)', 'ts'), 'function')).toEqual(['add']);
    expect(tokens(highlight(`run${' '.repeat(200_000)}()`, 'ts'), 'function')).toEqual(['run']);
    // Every UTF-16 code unit between the name and the parenthesis: a call exactly when \s matches it.
    for (let code = 0; code <= 0xffff; code++) {
      if (code === 0x28) continue;
      const unit = String.fromCharCode(code);
      expect(tokens(highlight(`f${unit}(`, 'ts'), 'function').includes('f'), `U+${code.toString(16)}`).toBe(/\s/.test(unit));
    }
  });

  it('marks no call without a parenthesis next, nor in a language without calls', () => {
    expect(tokens(highlight('value \t\n x', 'ts'), 'function')).toEqual([]);
    expect(tokens(highlight('value \u200b(x)', 'ts'), 'function')).toEqual([]);
    expect(tokens(highlight('value', 'ts'), 'function')).toEqual([]);
    expect(tokens(highlight('value \t\n\u3000', 'ts'), 'function')).toEqual([]);
    expect(tokens(highlight(`value${' '.repeat(200_000)}`, 'ts'), 'function')).toEqual([]);
    expect(tokens(highlight('deploy   (x)\nbuild(y)', 'bash'), 'function')).toEqual([]);
    expect(tokens(highlight('key = 1\nname (2)', 'toml'), 'function')).toEqual([]);
  });

  it('stays linear on hostile code', () => {
    // About 25,000 characters each: linear code takes a few ms, a quadratic scan would take seconds.
    const hostile = ['"'.repeat(25000), '/*'.repeat(12000), "'a".repeat(12000), 'r#"'.repeat(8000), '#['.repeat(12000), 'a('.repeat(12000), '<!--'.repeat(6000), '`'.repeat(25000), '$'.repeat(25000), ' --x'.repeat(6000), 'x = '.repeat(6000), '"""'.repeat(8000)];
    for (const language of Object.keys(LANGUAGES)) {
      for (const code of hostile) {
        // CPU time of this process: a busy machine makes the clock run on, not the work grow.
        const start = process.cpuUsage();
        highlight(code, language);
        const { user, system } = process.cpuUsage(start);
        expect((user + system) / 1000, `${language}: ${code.slice(0, 6)}`).toBeLessThan(300);
      }
    }
  });
});

describe('Markdown with highlight', () => {
  it('colors fenced code in a known language and marks the language on <pre>', () => {
    expect(renderMarkdown('```rust\nlet x = 1;\n```', { highlight: true })).toBe(
      '<pre data-language="rust"><code class="language-rust"><span class="tok-keyword">let</span> x = <span class="tok-number">1</span>;</code></pre>',
    );
  });

  it('leaves code as before without the option or for an unknown language', () => {
    expect(renderMarkdown('```rust\nlet x = 1;\n```')).toBe('<pre><code class="language-rust">let x = 1;</code></pre>');
    expect(renderMarkdown('```cobol\nMOVE A\n```', { highlight: true })).toBe('<pre><code class="language-cobol">MOVE A</code></pre>');
  });
});
