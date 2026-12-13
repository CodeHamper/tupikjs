import { describe, expect, expectTypeOf, it } from 'vitest';
import { renderMarkdown, renderMarkdownWithToc } from '../content.js';
import type { InlineTransformContext, MarkdownOptions } from '../content.js';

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

describe('Markdown smartypants', () => {
  it('leaves quotes, dashes and ellipsis alone by default', () => {
    const html = renderMarkdown(`"quoted" -- don't...`);

    expect(html).not.toContain('“');
    expect(html).not.toContain('—');
    expect(html).not.toContain('…');
    expect(html).toContain('--');
  });

  it('educates quotes, dashes and ellipsis when enabled', () => {
    const html = renderMarkdown(`"double" and 'single' and don't -- wait --- go...`, { smartypants: true });

    expect(html).toContain('“double”');
    expect(html).toContain('‘single’');
    expect(html).toContain('don’t');
    expect(html).toContain('– wait — go…');
    expect(html).not.toContain('--');
    expect(html).not.toContain('...');
  });

  it('keeps dashes when smartypants disables them', () => {
    const html = renderMarkdown(`"quoted" -- wait...`, { smartypants: { dashes: false } });

    expect(html).toContain('“quoted”');
    expect(html).toContain('-- wait…');
    expect(html).not.toContain('–');
  });

  it('does not touch code spans, escaped quotes, URLs or footnote labels', () => {
    const code = renderMarkdown('`"code" -- x...`', { smartypants: true });

    expect(code).not.toContain('“');
    expect(code).not.toContain('…');
    expect(code).toContain('--');

    const escaped = renderMarkdown(String.raw`\"not smart\"`, { smartypants: true });

    expect(escaped).not.toContain('“');
    expect(escaped).toContain('&#34;not smart&#34;');

    const links = renderMarkdown('[a](/x--y) and https://a.dev/x--y', { smartypants: true });

    expect(links).toContain('href="/x--y"');
    expect(links).toContain('href="https://a.dev/x--y"');

    const note = renderMarkdown('Text[^a--b].\n\n[^a--b]: A note.', { smartypants: true });

    expect(note).toContain('href="#fn-a--b"');
    expect(note).toContain('data-footnote-ref');
  });
});

describe('Markdown emphasis', () => {
  it('pairs strong, emphasis and strikethrough across a line break of the same paragraph', () => {
    expect(renderMarkdown('**bold\nstill bold** end')).toBe('<p><strong>bold\nstill bold</strong> end</p>');
    expect(renderMarkdown('*em\nstill em* end')).toBe('<p><em>em\nstill em</em> end</p>');
    expect(renderMarkdown('__bold\nstill bold__ and _em\nstill em_')).toBe('<p><strong>bold\nstill bold</strong> and <em>em\nstill em</em></p>');
    expect(renderMarkdown('~~gone\nstill gone~~')).toBe('<p><del>gone\nstill gone</del></p>');
    expect(renderMarkdown('***both\nlines***')).toBe('<p><em><strong>both\nlines</strong></em></p>');
  });

  it('never pairs across a paragraph break', () => {
    expect(renderMarkdown('**open\n\nclose**')).toBe('<p>**open</p>\n<p>close**</p>');
  });

  it('pairs around a link, a reference link, an autolink and a bare URL', () => {
    expect(renderMarkdown('**veja [x](y) aqui**')).toBe('<p><strong>veja <a href="y">x</a> aqui</strong></p>');
    expect(renderMarkdown('*veja [x](y) aqui*')).toBe('<p><em>veja <a href="y">x</a> aqui</em></p>');
    expect(renderMarkdown('**see [x][r] here**\n\n[r]: /y')).toBe('<p><strong>see <a href="/y">x</a> here</strong></p>');
    expect(renderMarkdown('**see <https://a.dev> here**')).toBe('<p><strong>see <a href="https://a.dev">https://a.dev</a> here</strong></p>');
    expect(renderMarkdown('**see https://a.dev here**')).toBe('<p><strong>see <a href="https://a.dev">https://a.dev</a> here</strong></p>');
    expect(renderMarkdown('**a [x](y) b [z](w) c**')).toBe('<p><strong>a <a href="y">x</a> b <a href="w">z</a> c</strong></p>');
  });

  it('keeps emphasis inside a link label, alone or inside outer emphasis', () => {
    expect(renderMarkdown('[**texto**](url)')).toBe('<p><a href="url"><strong>texto</strong></a></p>');
    expect(renderMarkdown('*a [**b**](u) c*')).toBe('<p><em>a <a href="u"><strong>b</strong></a> c</em></p>');
    expect(renderMarkdown('**a [`code`](u) b**')).toBe('<p><strong>a <a href="u"><code>code</code></a> b</strong></p>');
  });

  it('does not let emphasis cross a link boundary', () => {
    expect(renderMarkdown('[*a](u) b*')).toBe('<p><a href="u">*a</a> b*</p>');
  });

  it('leaves asterisks next to a space as text, so stray ones never pair across lines', () => {
    expect(renderMarkdown('2 * 3\nand 4 * 5')).toBe('<p>2 * 3\nand 4 * 5</p>');
    expect(renderMarkdown('a* note\nand b* note')).toBe('<p>a* note\nand b* note</p>');
  });

  it('keeps an image and a footnote reference working inside emphasis', () => {
    expect(renderMarkdown('**a ![alt](/i.png) b**')).toBe('<p><strong>a <img src="/i.png" alt="alt" loading="lazy" decoding="async"> b</strong></p>');
    expect(renderMarkdown('**a[^n] b**\n\n[^n]: note')).toContain('<strong>a<sup><a href="#fn-n" id="fnref-n" data-footnote-ref>1</a></sup> b</strong>');
  });

  it('educates quotes around a link by the text on both sides', () => {
    expect(renderMarkdown('"[x](y)"', { smartypants: true })).toBe('<p>“<a href="y">x</a>”</p>');
  });
});

describe('Markdown transformInline', () => {
  const linkify = (source: string): string => source.replace(/\bTupik\b/g, '[Tupik](/framework/)');

  it('parses links injected by the transform and leaves code spans alone', () => {
    expect(renderMarkdown('The Tupik router, not `Tupik` code.', { transformInline: linkify })).toBe(
      '<p>The <a href="/framework/">Tupik</a> router, not <code>Tupik</code> code.</p>',
    );
  });

  it('does not run inside fenced code blocks', () => {
    const html = renderMarkdown('```\nTupik\n```', { transformInline: linkify });

    expect(html).not.toContain('<a href="/framework/">');
    expect(html).toContain('Tupik');
  });
});

describe('Markdown transformInline context', () => {
  it('passes the path and slug from the options, and marks heading sources', () => {
    const calls: { source: string; context: InlineTransformContext }[] = [];
    const record = (source: string, context: InlineTransformContext): string => {
      calls.push({ source, context });
      return source;
    };

    renderMarkdown('# Title\n\nBody\n\nSetext\n---\n\n- item\n\n| a |\n| - |\n| b |', {
      path: 'content/terms/router.md',
      slug: 'router',
      transformInline: record,
    });

    expect(calls.map((call) => [call.source, call.context.heading])).toEqual([
      ['Title', true],
      ['Body', false],
      ['Setext', true],
      ['item', false],
      ['a', false],
      ['b', false],
    ]);
    expect(calls.every((call) => call.context.path === 'content/terms/router.md' && call.context.slug === 'router')).toBe(true);
  });

  it('leaves path and slug undefined when the options do not give them', () => {
    let seen: InlineTransformContext | undefined;
    renderMarkdown('Body', { transformInline: (source, context) => ((seen = context), source) });

    expect(seen?.path).toBeUndefined();
    expect(seen?.slug).toBeUndefined();
    expect(seen?.heading).toBe(false);
  });

  it('shares one seen set across the calls of a document and starts a fresh one per document', () => {
    const sets: Set<string>[] = [];
    const firstOnly = (source: string, context: InlineTransformContext): string => {
      sets.push(context.seen);
      return source.replace(/\bTupik\b/g, (match) => {
        if (context.seen.has('tupik')) return match;
        context.seen.add('tupik');
        return '[Tupik](/framework/)';
      });
    };
    const options = { transformInline: firstOnly };

    expect(renderMarkdown('Tupik and Tupik.\n\nTupik again.', options)).toBe(
      '<p><a href="/framework/">Tupik</a> and Tupik.</p>\n<p>Tupik again.</p>',
    );
    expect(renderMarkdown('Tupik.', options)).toBe('<p><a href="/framework/">Tupik</a>.</p>');
    expect(new Set(sets).size).toBe(2);
  });

  it('expresses a glossary plugin: first mention, no headings, no self link, origin from the path', () => {
    // Skips existing links (inline and reference) and links each term once per document, never in a heading.
    const LINK_OR_TERM = /(!?\[[^[\]]*\](?:\([^()\s]*\)|\[[^[\]]*\])?)|(?<![\p{L}\p{N}])(neural\s+network|network)(?![\p{L}\p{N}]|[.,]\p{N})/giu;
    const glossary = (source: string, context: InlineTransformContext): string => {
      if (context.heading) return source;
      const origin = context.path?.replace(/^.*\/content\/(\w+)\/([^/]+)\.md$/, '/$1/$2');
      if (context.slug !== undefined) context.seen.add(context.slug);
      return source.replace(LINK_OR_TERM, (match, link: string | undefined, term: string | undefined) => {
        if (link !== undefined || term === undefined) return match;
        const slug = term.toLowerCase().replace(/\s+/g, '-');
        if (context.seen.has(slug)) return match;
        context.seen.add(slug);
        return `[${term}](/terms/${slug}?from=${encodeURIComponent(origin ?? '')})`;
      });
    };

    const html = renderMarkdown('# Neural network\n\nA [network](/x) and a neural\nnetwork, then a network and a neural network.', {
      path: '../src/content/events/1958.md',
      slug: '1958',
      transformInline: glossary,
    });

    expect(html).toBe(
      '<h1>Neural network</h1>\n<p>A <a href="/x">network</a> and a <a href="/terms/neural-network?from=%2Fevents%2F1958">neural\nnetwork</a>, ' +
        'then a <a href="/terms/network?from=%2Fevents%2F1958">network</a> and a neural network.</p>',
    );

    const own = renderMarkdown('A network.', { path: 'content/terms/network.md', slug: 'network', transformInline: glossary });

    expect(own).toBe('<p>A network.</p>');
  });

  it('keeps one-argument callbacks working', () => {
    const oneArgument = (source: string): string => source.toUpperCase();

    expect(renderMarkdown('# a\n\nb', { transformInline: oneArgument })).toBe('<h1>A</h1>\n<p>B</p>');
    expectTypeOf(oneArgument).toMatchTypeOf<NonNullable<MarkdownOptions['transformInline']>>();
  });

  it('changes nothing when path or slug is given without a transform', () => {
    const source = '# Title\n\nSome *text* with [a link](/x) and `code`.\n\n- [ ] task\n\n| a |\n| - |\n| b |\n\nNote[^1].\n\n[^1]: The note.';

    expect(renderMarkdown(source, { path: 'a/b.md', slug: 'b' })).toBe(renderMarkdown(source));
    expect(renderMarkdownWithToc(source, { path: 'a/b.md', slug: 'b' })).toEqual(renderMarkdownWithToc(source));
  });
});
