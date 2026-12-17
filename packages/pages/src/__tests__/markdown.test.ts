import { describe, expect, expectTypeOf, it } from 'vitest';
import { mapText, renderMarkdown, renderMarkdownWithToc } from '../content.js';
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

  it('educates an ellipsis and a closing quote right after a code span', () => {
    expect(renderMarkdown('Wait `thirty`... ok', { smartypants: true })).toBe('<p>Wait <code>thirty</code>… ok</p>');
    expect(renderMarkdown('"use `fifteen`"', { smartypants: true })).toBe('<p>“use <code>fifteen</code>”</p>');
    expect(renderMarkdown('`a`-- b `c`--- d', { smartypants: true })).toBe('<p><code>a</code>– b <code>c</code>— d</p>');
    expect(renderMarkdown('`"x"...`...', { smartypants: true })).toBe('<p><code>&#34;x&#34;...</code>…</p>');
  });

  it('opens a quote right after an emphasis opener', () => {
    expect(renderMarkdown('**"quoted" text**', { smartypants: true })).toBe('<p><strong>“quoted” text</strong></p>');
    expect(renderMarkdown('say *"a"* and _\'b\'_ and __"c"__', { smartypants: true })).toBe(
      '<p>say <em>“a”</em> and <em>‘b’</em> and <strong>“c”</strong></p>',
    );
    expect(renderMarkdown('("*a*")', { smartypants: true })).toBe('<p>(“<em>a</em>”)</p>');
  });

  it('still closes a quote right after an emphasis closer', () => {
    expect(renderMarkdown('"this is *important*" and \'so is **this**\'', { smartypants: true })).toBe(
      '<p>“this is <em>important</em>” and ‘so is <strong>this</strong>’</p>',
    );
    expect(renderMarkdown("the *dog*'s bone", { smartypants: true })).toBe('<p>the <em>dog</em>’s bone</p>');
  });

  it('keeps an escaped character and the one after it as written', () => {
    expect(renderMarkdown(String.raw`\"a" and \...`, { smartypants: true })).toBe('<p>&#34;a” and ...</p>');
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

describe('Markdown transformCodeSpan', () => {
  it('replaces an inline code span with the returned HTML', () => {
    const pronounce = (code: string): string => `<span class="ing-frase"><code>${code}</code><span class="ing-som">[${code}]</span></span>`;

    expect(renderMarkdown('Say `run` now.', { transformCodeSpan: pronounce })).toBe(
      '<p>Say <span class="ing-frase"><code>run</code><span class="ing-som">[run]</span></span> now.</p>',
    );
  });

  it('hands the raw code text to the callback and keeps the default span on undefined', () => {
    const seen: string[] = [];
    const html = renderMarkdown('`<x>` and `y`', {
      transformCodeSpan: (code) => {
        seen.push(code);
        return code === 'y' ? undefined : `<b>${code}</b>`;
      },
    });

    expect(seen).toEqual(['<x>', 'y']);
    expect(html).toBe('<p><b><x></b> and <code>y</code></p>');
  });

  it('passes the document context and marks code spans in headings', () => {
    const calls: [string, boolean, string | undefined, string | undefined][] = [];

    renderMarkdown('# `run`\n\n`run`', {
      path: 'content/licoes/run.md',
      slug: 'run',
      transformCodeSpan: (code, context) => {
        calls.push([code, context.heading, context.path, context.slug]);
        return undefined;
      },
    });

    expect(calls).toEqual([
      ['run', true, 'content/licoes/run.md', 'run'],
      ['run', false, 'content/licoes/run.md', 'run'],
    ]);
  });

  it('does not run inside fenced code blocks', () => {
    let count = 0;
    const html = renderMarkdown('```\nrun\n```\n\n`run`', {
      transformCodeSpan: () => {
        count += 1;
        return undefined;
      },
    });

    expect(count).toBe(1);
    expect(html).toContain('run');
  });

  it('keeps the plain text of a transformed span as text in attributes and the toc', () => {
    const options = { transformCodeSpan: (code: string): string => `<span><code>${code}</code><span>!</span></span>` };

    expect(renderMarkdown('![`x`](/i.png)', options)).toBe('<p><img src="/i.png" alt="x" loading="lazy" decoding="async"></p>');
    const doc = renderMarkdownWithToc('# Say `run`', options);
    expect(doc.toc[0]?.text).toBe('Say run');
    expect(doc.html).toContain('<span><code>run</code><span>!</span></span>');
  });
});

describe('Markdown linkAttributes', () => {
  it('adds the returned attributes after href and title, in a fixed order', () => {
    const html = renderMarkdown('[docs](https://tupik.org "Home")', {
      linkAttributes: () => ({ hreflang: 'en', rel: 'nofollow', target: '_blank', class: 'ext' }),
    });

    expect(html).toBe('<p><a href="https://tupik.org" title="Home" class="ext" target="_blank" rel="nofollow noopener" hreflang="en">docs</a></p>');
  });

  it('tells the callback the href, the title as plain text and whether the link leaves the site', () => {
    const seen: { href: string; title?: string; external: boolean }[] = [];
    renderMarkdown('[a](https://a.dev "T `x`") [b](/b) [c](#c) [d](./d) [e](mailto:a@b.co) [f](HTTP://f.dev)', {
      linkAttributes: (link) => void seen.push(link),
    });

    expect(seen).toEqual([
      { href: 'https://a.dev', title: 'T x', external: true },
      { href: '/b', external: false },
      { href: '#c', external: false },
      { href: './d', external: false },
      { href: 'mailto:a@b.co', external: false },
      { href: 'HTTP://f.dev', external: true },
    ]);
  });

  it('always puts noopener in rel when target is emitted, once', () => {
    const withRel = (rel: string | undefined): string =>
      renderMarkdown('[x](https://a.dev)', { linkAttributes: () => (rel === undefined ? { target: '_blank' } : { target: '_blank', rel }) });

    expect(withRel(undefined)).toBe('<p><a href="https://a.dev" target="_blank" rel="noopener">x</a></p>');
    expect(withRel('noreferrer')).toBe('<p><a href="https://a.dev" target="_blank" rel="noreferrer noopener">x</a></p>');
    expect(withRel('NoOpener noreferrer')).toBe('<p><a href="https://a.dev" target="_blank" rel="NoOpener noreferrer">x</a></p>');
    expect(renderMarkdown('[x](/a)', { linkAttributes: () => ({ rel: 'nofollow' }) })).toBe('<p><a href="/a" rel="nofollow">x</a></p>');
  });

  it('escapes every value and ignores anything outside the closed list', () => {
    const hostile = (): { class: string } => ({ class: 'a" onclick="x', target: '_top', onclick: 'x()', style: 'x', href: 'javascript:x' }) as { class: string };

    expect(renderMarkdown('[x](/a)', { linkAttributes: hostile })).toBe('<p><a href="/a" class="a&#34; onclick=&#34;x">x</a></p>');
    expect(renderMarkdown('[x](/a)', { linkAttributes: () => ({ class: 7 }) as unknown as { class: string } })).toBe('<p><a href="/a">x</a></p>');
  });

  it('leaves the link as it was when the callback returns undefined', () => {
    expect(renderMarkdown('[x](/a "t")', { linkAttributes: () => undefined })).toBe('<p><a href="/a" title="t">x</a></p>');
  });

  it('applies to inline and reference links only: not to autolinks, bare URLs, images or footnotes', () => {
    const html = renderMarkdown('[a](/a) [b][r] <https://c.dev> https://d.dev ![e](/e.png) f[^n]\n\n[r]: /b\n\n[^n]: note', {
      linkAttributes: () => ({ class: 'k' }),
    });

    expect(html.match(/class="k"/g)).toHaveLength(2);
    expect(html).toContain('<a href="/a" class="k">a</a>');
    expect(html).toContain('<a href="/b" class="k">b</a>');
    expect(html).toContain('<a href="https://c.dev">https://c.dev</a>');
    expect(html).toContain('<a href="https://d.dev">https://d.dev</a>');
  });

  it('passes the same context transformInline gets', () => {
    const calls: [string, boolean, string | undefined, string | undefined][] = [];
    renderMarkdown('# [h](/h)\n\n[p](/p)', {
      path: 'a/b.md',
      slug: 'b',
      linkAttributes: (link, context) => void calls.push([link.href, context.heading, context.path, context.slug]),
    });

    expect(calls).toEqual([
      ['/h', true, 'a/b.md', 'b'],
      ['/p', false, 'a/b.md', 'b'],
    ]);
  });
});

describe('mapText', () => {
  const upper = (text: string): string => text.toUpperCase();
  const codeMark = `${String.fromCharCode(0xe0f0)}0${String.fromCharCode(0xe0f1)}`;
  const escapedStar = String.fromCharCode(0xe000 + '*'.charCodeAt(0));

  it('transforms plain text', () => {
    expect(mapText('plain text', upper)).toBe('PLAIN TEXT');
  });

  it('leaves inline links, images and reference links intact', () => {
    expect(mapText('a [b c](/d "e") f', upper)).toBe('A [b c](/d "e") F');
    expect(mapText('a ![b](/c.png) d', upper)).toBe('A ![b](/c.png) D');
    expect(mapText('a [b][c] d [e][] f [g] h[^i]', upper)).toBe('A [b][c] D [e][] F [g] H[^i]');
    expect(mapText('see [Rust](/wiki/Rust_(language)) now', upper)).toBe('SEE [Rust](/wiki/Rust_(language)) NOW');
  });

  it('leaves inline HTML tags, autolinks and bare URLs intact', () => {
    expect(mapText('a <abbr title="b c">d</abbr> e', upper)).toBe('A <abbr title="b c">D</abbr> E');
    expect(mapText('a <https://b.dev/c> d https://e.dev/f g www.h.dev.', upper)).toBe('A <https://b.dev/c> D https://e.dev/f G www.h.dev.');
  });

  it('leaves code span marks and escaped punctuation intact', () => {
    expect(mapText(`a ${codeMark} b${escapedStar}c`, upper)).toBe(`A ${codeMark} B${escapedStar}C`);
    expect(mapText('a `b` c ``d`e`` f ' + '\\*g', upper)).toBe('A `b` C ``d`e`` F ' + '\\*G');
  });

  it('hands emphasis markers to the callback as text and keeps what it returns as Markdown source', () => {
    const runs: string[] = [];
    const out = mapText('**a** *b* [c](/d) ~~e~~', (text) => (runs.push(text), text));

    expect(out).toBe('**a** *b* [c](/d) ~~e~~');
    expect(runs).toEqual(['**a** *b* ', ' ~~e~~']);
  });

  it('never calls the callback with an empty run', () => {
    const runs: string[] = [];
    mapText('[a](/b)[c](/d)', (text) => (runs.push(text), text));

    expect(runs).toEqual([]);
  });

  it('works as a transformInline that links terms outside links, code and tags', () => {
    const linkify = (source: string): string => mapText(source, (text) => text.replace(/\bTupik\b/g, '[Tupik](/framework/)'));
    const html = renderMarkdown('**Tupik** and `Tupik` and [Tupik docs](/docs) and <abbr title="Tupik">T</abbr>.', { html: ['abbr'], transformInline: linkify });

    expect(html).toBe(
      '<p><strong><a href="/framework/">Tupik</a></strong> and <code>Tupik</code> and <a href="/docs">Tupik docs</a> and <abbr title="Tupik">T</abbr>.</p>',
    );
  });
});

describe('Markdown escaped backticks and rendered TOC text', () => {
  it('an escaped backtick is literal text, never a code-span delimiter', () => {
    expect(renderMarkdown('Use \\`code\\` here.')).toBe('<p>Use `code` here.</p>');
  });

  it('an escaped backslash before a backtick still opens a code span', () => {
    expect(renderMarkdown('\\\\`code`')).toBe('<p>\\<code>code</code></p>');
  });

  it('an escaped backtick in a heading is literal in the TOC text', () => {
    const toc = renderMarkdownWithToc('# Use \\`code\\` literally').toc;

    expect(toc[0]?.text).toBe('Use `code` literally');
  });

  it('the TOC text is the rendered heading text (smartypants quotes, emphasis and links resolved)', () => {
    const toc = renderMarkdownWithToc('# "Quoted" and *Em* [Link](/x) `code`', { smartypants: true }).toc;

    expect(toc[0]?.text).toBe('“Quoted” and Em Link code');
  });

  it('the TOC text keeps straight quotes when smartypants is off', () => {
    const toc = renderMarkdownWithToc('# "Quoted" and *Em* [Link](/x) `code`').toc;

    expect(toc[0]?.text).toBe('"Quoted" and Em Link code');
  });
});
