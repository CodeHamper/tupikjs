import { describe, expect, it } from 'vitest';
import { renderMarkdown, renderMarkdownWithToc } from '../content.js';

const LESSON = [
  'Try it first.',
  '',
  '<details>',
  '<summary>Answer</summary>',
  '',
  '```rust',
  'let x = 5;',
  '```',
  '',
  '</details>',
].join('\n');

describe('Markdown html: allowed elements', () => {
  it('escapes every tag by default', () => {
    expect(renderMarkdown('<details>x</details> <kbd>K</kbd>')).toBe('<p>&#60;details&#62;x&#60;/details&#62; &#60;kbd&#62;K&#60;/kbd&#62;</p>');
  });

  it('keeps a details block with Markdown inside, as lessons write it', () => {
    expect(renderMarkdown(LESSON, { html: ['details', 'summary'] })).toBe(
      [
        '<p>Try it first.</p>',
        '<details>\n<summary>Answer</summary>',
        '<pre><code class="language-rust">let x = 5;</code></pre>',
        '</details>',
      ].join('\n'),
    );
  });

  it('keeps allowed inline elements and escapes the rest', () => {
    expect(renderMarkdown('Press <kbd>Ctrl</kbd> + <b>K</b>', { html: ['kbd'] })).toBe('<p>Press <kbd>Ctrl</kbd> + &#60;b&#62;K&#60;/b&#62;</p>');
  });

  it('rebuilds a tag with the safe attributes only', () => {
    const html = renderMarkdown('<details open class="hint" onclick="x()" style="color:red" id="a" dir="evil"><summary title=\'t\'>S</summary></details>', { html: ['details', 'summary'] });
    expect(html).toBe('<details open class="hint"><summary title="t">S</summary></details>');
  });

  it('closes what the text leaves open and drops a stray closing tag', () => {
    expect(renderMarkdown('</div>\n\n<details>\n<summary>S</summary>', { html: ['details', 'summary', 'div'] })).toBe('<details>\n<summary>S</summary></details>');
    expect(renderMarkdown('a <kbd>b', { html: ['kbd'] })).toBe('<p>a <kbd>b</p></kbd>');
  });

  it('refuses an element that can run code or load content', () => {
    for (const name of ['script', 'iframe', 'style', 'img', 'a', 'form', 'svg', 'object']) {
      expect(() => renderMarkdown('x', { html: [name] })).toThrow(`<${name}> cannot be allowed`);
    }
  });

  it('never lets an attribute value break out of the tag', () => {
    expect(renderMarkdown('<span title="a&quot; onmouseover=&quot;x">y</span>', { html: ['span'] })).toBe('<p><span title="a&#38;quot; onmouseover=&#38;quot;x">y</span></p>');
  });
});

describe('Markdown slugs: github', () => {
  // Expected ids from github-slugger 2.0.0, the slugger of GitHub, Astro and rehype-slug.
  const GITHUB: readonly [string, string][] = [
    ['Introdução', 'introdução'],
    ['Introdução', 'introdução-1'],
    ['Café & Código', 'café--código'],
    ['Hello, World!', 'hello-world'],
    ['1. Primeiros passos', '1-primeiros-passos'],
    ['`Vec<T>` e slices', 'vect-e-slices'],
    ['Ação rápida 🚀', 'ação-rápida-'],
    ['C++ vs. Rust', 'c-vs-rust'],
    ['snake_case_name', 'snake_case_name'],
    ['what’s new?', 'whats-new'],
    ['Option<&str>', 'optionstr'],
    ['emoji 😀 test', 'emoji--test'],
    ['日本語 タイトル', '日本語-タイトル'],
    ['100% safe', '100-safe'],
    ['über—dash', 'überdash'],
  ];

  it('gives the ids GitHub gives', () => {
    const { toc } = renderMarkdownWithToc(GITHUB.map(([title]) => `## ${title}`).join('\n'), { slugs: 'github' });
    expect(toc.map((heading) => heading.id)).toEqual(GITHUB.map(([, id]) => id));
  });

  it('keeps the tupik style by default', () => {
    expect(renderMarkdownWithToc('# Introdução\n# Introdução').toc.map((heading) => heading.id)).toEqual(['introducao', 'introducao-2']);
  });
});

describe('Markdown extras', () => {
  it('renders footnotes in order of reference, with links both ways', () => {
    const html = renderMarkdown('Rust[^r] and Go[^g] and Rust again[^r].\n\n[^g]: A language.\n[^r]: Another one.\n[^unused]: Never shown.');
    expect(html).toContain('Rust<sup><a href="#fn-r" id="fnref-r" data-footnote-ref>1</a></sup>');
    expect(html).toContain('Go<sup><a href="#fn-g" id="fnref-g" data-footnote-ref>2</a></sup>');
    expect(html).toContain('id="fnref-r-2" data-footnote-ref>1</a>');
    expect(html).toContain('<li id="fn-r"><p>Another one. <a href="#fnref-r" data-footnote-backref aria-label="Back to reference 1">↩</a> <a href="#fnref-r-2"');
    expect(html).not.toContain('Never shown');
    expect(html.indexOf('id="fn-r"')).toBeLessThan(html.indexOf('id="fn-g"'));
  });

  it('keeps an undefined footnote reference and a definition inside code as text', () => {
    expect(renderMarkdown('See [^x].')).toBe('<p>See [^x].</p>');
    expect(renderMarkdown('```\n[^a]: code\n```')).toBe('<pre><code>[^a]: code</code></pre>');
  });

  it('puts the language and the title of a code block on pre', () => {
    expect(renderMarkdown('```rust title="src/main.rs"\nfn main() {}\n```')).toBe(
      '<pre data-language="rust" data-title="src/main.rs"><code class="language-rust">fn main() {}</code></pre>',
    );
    expect(renderMarkdown("~~~ title='<x>'\na\n~~~")).toBe('<pre data-title="&#60;x&#62;"><code>a</code></pre>');
  });

  it('links bare www addresses over https and leaves trailing punctuation out', () => {
    expect(renderMarkdown('See www.tupik.org, or https://tupik.org/docs.')).toBe(
      '<p>See <a href="https://www.tupik.org">www.tupik.org</a>, or <a href="https://tupik.org/docs">https://tupik.org/docs</a>.</p>',
    );
  });

  it('does not break emphasis or links inside a URL', () => {
    expect(renderMarkdown('https://a.dev/snake_case_name and [x](https://a.dev/a_b_c)')).toBe(
      '<p><a href="https://a.dev/snake_case_name">https://a.dev/snake_case_name</a> and <a href="https://a.dev/a_b_c">x</a></p>',
    );
  });

  it('renders a checked task as a disabled checkbox', () => {
    expect(renderMarkdown('- [x] done')).toBe('<ul><li class="task-list-item"><input type="checkbox" disabled checked> done</li></ul>');
  });
});

describe('Markdown code spans inside other syntax', () => {
  it('keeps emphasis and links around code', () => {
    expect(renderMarkdown('- **`for`**: loops\n- [`Vec`](https://doc.rust-lang.org/std/vec/)')).toBe(
      '<ul><li><strong><code>for</code></strong>: loops</li><li><a href="https://doc.rust-lang.org/std/vec/"><code>Vec</code></a></li></ul>',
    );
  });

  it('puts code as plain text in attributes and URLs, never as markup', () => {
    expect(renderMarkdown('![a `b` c](/x.png "t `u`")')).toBe('<p><img src="/x.png" alt="a b c" loading="lazy" decoding="async" title="t u"></p>');
    expect(renderMarkdown('[x](/a`b`c)')).toBe('<p><a href="/abc">x</a></p>');
    expect(renderMarkdown('<span title="`x`">y</span>', { html: ['span'] })).toBe('<p><span title="x">y</span></p>');
  });
});

describe('Markdown emphasis that would cross', () => {
  it('nests strong inside emphasis and never crosses tags', () => {
    expect(renderMarkdown('***x***')).toBe('<p><em><strong>x</strong></em></p>');
    expect(renderMarkdown('**a *b***')).not.toMatch(/<strong>[^/]*<em>[^/]*<\/strong>/);
  });

  it('keeps a link whose URL has parentheses, and drops an unsafe one whole', () => {
    expect(renderMarkdown('[w](/wiki/Rust_(lang))')).toBe('<p><a href="/wiki/Rust_(lang)">w</a></p>');
    expect(renderMarkdown('[x](javascript:alert(1))')).toBe('<p>x</p>');
  });
});

describe('Markdown comments', () => {
  it('drops HTML comments, inline and as blocks, and keeps an unclosed one as text', () => {
    expect(renderMarkdown('<!--\nnote\n-->\n\ntext <!-- hidden --> here')).toBe('<p>text  here</p>');
    expect(renderMarkdown('a <!-- open')).toBe('<p>a &#60;!-- open</p>');
    expect(renderMarkdown('`<!-- kept -->`')).toBe('<p><code>&#60;!-- kept --&#62;</code></p>');
  });
});
