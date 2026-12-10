import { describe, expect, it } from 'vitest';
import { renderMarkdown, renderMarkdownWithToc } from '../content.js';

describe('Markdown tables', () => {
  it('renders per-column alignment and inline markup in cells', () => {
    const html = renderMarkdown(
      [
        '| Name | Price | Note |',
        '| :--- | ---: | :---: |',
        '| **A** | `10` | [site](https://a.dev) |',
      ].join('\n'),
    );

    expect(html).toBe(
      [
        '<table>',
        '<thead>',
        '<tr><th align="left">Name</th><th align="right">Price</th><th align="center">Note</th></tr>',
        '</thead>',
        '<tbody>',
        '<tr><td align="left"><strong>A</strong></td><td align="right"><code>10</code></td><td align="center"><a href="https://a.dev">site</a></td></tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    );
  });

  it('keeps an escaped pipe inside a cell and fits each row to the header columns', () => {
    const html = renderMarkdown(['| op | meaning |', '| --- | --- |', '| `a \\| b` | either |', '| x | y | extra |', '| only |'].join('\n'));

    expect(html).toContain('<td><code>a | b</code></td><td>either</td>');
    expect(html).toContain('<td>x</td><td>y</td></tr>');
    expect(html).not.toContain('extra');
    expect(html).toContain('<td>only</td><td></td></tr>');
  });

  it('omits the body when the table has only a header', () => {
    expect(renderMarkdown('| a |\n| --- |')).toBe('<table>\n<thead>\n<tr><th>a</th></tr>\n</thead>\n</table>');
  });

  it('leaves the table between paragraphs and accepts rows without outer pipes', () => {
    const html = renderMarkdown(['Intro', 'a | b', '--- | ---', '1 | 2', 'Outro'].join('\n'));

    expect(html).toContain('<p>Intro</p>');
    expect(html).toContain('<tr><th>a</th><th>b</th></tr>');
    expect(html).toContain('<tr><td>1</td><td>2</td></tr>');
    expect(html).toContain('<p>Outro</p>');
  });

  it('needs as many delimiter cells as header cells', () => {
    const html = renderMarkdown(['| a | b | c |', '| --- | --- |'].join('\n'));

    expect(html).not.toContain('<table>');
    expect(html).toBe('<p>| a | b | c |\n| --- | --- |</p>');
  });

  it('accepts one hyphen per delimiter cell', () => {
    const html = renderMarkdown(['| a | b |', '|-|-:|', '| 1 | 2 |'].join('\n'));

    expect(html).toContain('<tr><th>a</th><th align="right">b</th></tr>');
    expect(html).toContain('<tr><td>1</td><td align="right">2</td></tr>');
  });

  it('does not take a bare --- line for a delimiter: it underlines a heading, as in CommonMark', () => {
    expect(renderMarkdown(['a | b', '---'].join('\n'))).toBe('<h2>a | b</h2>');
  });
});

describe('Markdown headings', () => {
  it('removes accents, lowercases and makes ids unique when asked', () => {
    const html = renderMarkdown(
      ['# Introdução', '## Introdução', '### Café & Código', '#### Introdução'].join('\n'),
      { headingIds: true },
    );

    expect(html).toContain('<h1 id="introducao">Introdução</h1>');
    expect(html).toContain('<h2 id="introducao-2">Introdução</h2>');
    expect(html).toContain('<h3 id="cafe-codigo">Café &#38; Código</h3>');
    expect(html).toContain('<h4 id="introducao-3">Introdução</h4>');
  });

  it('keeps the default output without ids', () => {
    expect(renderMarkdown('# Title')).toBe('<h1>Title</h1>');
  });

  it('does not collide with an id a later heading would generate', () => {
    const html = renderMarkdown(['# A', '# A', '# A 2', '## ...'].join('\n'), { headingIds: true });

    expect(html).toContain('<h1 id="a">A</h1>');
    expect(html).toContain('<h1 id="a-2">A</h1>');
    expect(html).toContain('<h1 id="a-2-2">A 2</h1>');
    expect(html).toContain('<h2 id="section">...</h2>');
  });

  it('returns the table of contents next to the html', () => {
    const document = renderMarkdownWithToc(['# One', '## Two *bold* `code`'].join('\n'));

    expect(document.html).toContain('<h1 id="one">One</h1>');
    expect(document.html).toContain('<h2 id="two-bold-code">Two <em>bold</em> <code>code</code></h2>');
    expect(document.toc).toEqual([
      { depth: 1, id: 'one', text: 'One' },
      { depth: 2, id: 'two-bold-code', text: 'Two bold code' },
    ]);
  });

  it('folds letters that do not decompose to ASCII', () => {
    expect(renderMarkdownWithToc('# Æsop Straß').toc).toEqual([{ depth: 1, id: 'aesop-strass', text: 'Æsop Straß' }]);
    expect(renderMarkdownWithToc('# Œuvre Øresund Đ Łódź').toc[0]?.id).toBe('oeuvre-oresund-d-lodz');
  });

  it('keeps heading ids in the toc function by default and honors headingIds: false', () => {
    expect(renderMarkdownWithToc('# One').html).toBe('<h1 id="one">One</h1>');

    const document = renderMarkdownWithToc('# One', { headingIds: false });

    expect(document.html).toBe('<h1>One</h1>');
    expect(document.toc).toEqual([{ depth: 1, id: 'one', text: 'One' }]);
  });
});

describe('Markdown images', () => {
  it('renders lazy decoded images with an optional title', () => {
    expect(renderMarkdown('![A cat](/cat.png "Um gato")')).toBe(
      '<p><img src="/cat.png" alt="A cat" loading="lazy" decoding="async" title="Um gato"></p>',
    );
    expect(renderMarkdown('![A cat](https://a.dev/cat.png)')).toBe(
      '<p><img src="https://a.dev/cat.png" alt="A cat" loading="lazy" decoding="async"></p>',
    );
  });

  it('turns a dangerous image or link into text', () => {
    const html = renderMarkdown(['![bad](javascript:alert)', '[bad](javascript:alert)', '![x](//evil.example/x)'].join('\n\n'));

    expect(html).toBe('<p>bad</p>\n<p>bad</p>\n<p>x</p>');
    expect(html).not.toContain('javascript');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<a');
  });

  it('drops a URL with a backslash or a mixed-case scheme, which browsers would follow off the site', () => {
    const html = renderMarkdown(['[a](/\\evil.example)', '[b](\\\\evil.example)', '[c](JaVaScRiPt:alert)'].join('\n\n'));

    expect(html).toBe('<p>a</p>\n<p>b</p>\n<p>c</p>');
  });

  it('escapes the alt text and the title', () => {
    expect(renderMarkdown('![<b>&](https://a.dev/x "a & b")')).toContain('alt="&#60;b&#62;&#38;"');
    expect(renderMarkdown('![x](https://a.dev/x "a & b")')).toContain('title="a &#38; b"');
  });
});

describe('Markdown notes', () => {
  it('keeps a warning as a blockquote', () => {
    expect(renderMarkdown('> **Note:** keep this.')).toBe('<blockquote><p><strong>Note:</strong> keep this.</p></blockquote>');
  });
});
