import { describe, expect, it } from 'vitest';
import { mapText, renderMarkdown, renderMarkdownWithToc } from '../content.js';

/**
 * Milliseconds of processor `run` takes, not of clock: on a busy machine the clock also counts the time other processes had
 * the processor. The work of a slow algorithm is all here, so the limit catches it as before. Vitest gives each test file its own
 * process, so nothing else is counted.
 */
function timed(run: () => unknown): number {
  const start = process.cpuUsage();
  run();
  const { user, system } = process.cpuUsage(start);
  return (user + system) / 1000;
}

describe('Markdown on hostile input', () => {
  it('caps blockquote nesting instead of overflowing the stack', () => {
    expect(() => renderMarkdown('>'.repeat(20000))).not.toThrow();
    const html = renderMarkdown('>'.repeat(40) + ' deep');
    expect(html.match(/<blockquote>/g)).toHaveLength(32);
    expect(html).toContain('deep');
    expect(renderMarkdown('> > a')).toBe('<blockquote><blockquote><p>a</p></blockquote></blockquote>');
  });

  const hostile: Readonly<Record<string, string>> = {
    brackets: '['.repeat(50000),
    images: '![a]('.repeat(20000),
    links: '[a]('.repeat(20000),
    underscores: ' _a'.repeat(30000),
    doubleUnderscores: ' __a'.repeat(30000),
    headingBrackets: '# ' + '['.repeat(30000),
    headingImages: '# ' + '![a]('.repeat(20000),
    headingUnderscores: '# ' + ' _a'.repeat(30000),
    tildes: '~~a '.repeat(30000),
    backticks: '`'.repeat(50000),
    doubleBackticks: '``a'.repeat(30000),
    unclosedTags: '<a '.repeat(30000),
    angleUrls: '<https://a'.repeat(20000),
    wwwRuns: 'www.'.repeat(30000),
    urlPunctuation: 'https://a' + '.'.repeat(50000),
    footnoteRefs: '[^a]'.repeat(30000) + '\n\n[^a]: note',
    manyFootnotes: Array.from({ length: 5000 }, (_, i) => `x[^n${i}]`).join(' ') + '\n\n' + Array.from({ length: 5000 }, (_, i) => `[^n${i}]: n`).join('\n'),
    backslashes: '\\'.repeat(50000),
    listItems: '- a\n'.repeat(10000),
    looseItems: '- a\n\n'.repeat(8000),
    fences: '```\n'.repeat(30000),
    tableRows: '| a | b |\n| - | - |\n' + '| 1 | 2 |\n'.repeat(8000),
    // 500 levels, far past the 32-level cap; the source itself grows with the square of the depth (indentation).
    unclosedComments: '<!-- a\n'.repeat(20000),
    closedComments: 'a <!-- b --> '.repeat(20000),
    undefinedReferences: '[a][b] '.repeat(20000),
    manyDefinitions: Array.from({ length: 20000 }, (_, i) => `[r${i}]: /p${i}`).join('\n') + '\n\n' + '[r1] '.repeat(1000),
    entityRuns: '&#&amp;&x;'.repeat(20000),
    indentedLines: '    code\n'.repeat(20000),
    repeatedHeadings: '# a\n'.repeat(5000),
    setextRuns: 'a\n===\n'.repeat(5000),
    strongEm: '***a '.repeat(20000),
    crossedEmphasis: '**a *b'.repeat(20000) + '***',
    parenLinks: '[a](b(c'.repeat(20000),
    multilineStrong: '**a\n'.repeat(20000),
    multilineEm: '*a\n'.repeat(30000),
    multilineSpacedEm: 'a * b\n'.repeat(30000),
    multilineStrike: '~~a\n'.repeat(30000),
    multilineUnderscores: '__a\n_b\n'.repeat(20000),
    multilineStrongEm: '***a\n'.repeat(20000),
    linksInStrong: '**a [x](y) '.repeat(10000),
    heldLinks: '**' + '[x](y) https://a.dev <https://b.dev> '.repeat(5000) + '**',
    deepList: Array.from({ length: 500 }, (_, i) => ' '.repeat(i * 2) + '- a').join('\n'),
  };
  for (const [name, source] of Object.entries(hostile)) {
    it(`renders ${name} in linear time`, () => {
      expect(timed(() => renderMarkdownWithToc(source))).toBeLessThan(500);
    });
    it(`maps the text of ${name} in linear time`, () => {
      expect(timed(() => mapText(source, (text) => text))).toBeLessThan(500);
    });
  }

  it('caps list nesting at the shared limit', () => {
    const source = Array.from({ length: 50 }, (_, i) => ' '.repeat(i * 2) + `- level ${i}`).join('\n');
    const html = renderMarkdown(source);
    expect(html.match(/<ul>/g)?.length).toBeLessThanOrEqual(33);
    expect(html).toContain('level 49');
  });

  it('allowed HTML stays linear on unclosed tags', () => {
    expect(timed(() => renderMarkdown('<kbd '.repeat(30000) + '<kbd>' + '</kbd>'.repeat(30000), { html: ['kbd'] }))).toBeLessThan(500);
  });

  it('keeps links, images and emphasis working', () => {
    expect(renderMarkdown('[a](/b "t") ![c](/d.png) **e** __f__ *g* _h_ snake_case_name')).toBe(
      '<p><a href="/b" title="t">a</a> <img src="/d.png" alt="c" loading="lazy" decoding="async"> <strong>e</strong> <strong>f</strong> <em>g</em> <em>h</em> snake_case_name</p>',
    );
    expect(renderMarkdown('__a_b__ and _x_y_')).toBe('<p><strong>a_b</strong> and <em>x_y</em></p>');
  });
});

describe('Markdown scanners stay linear on hostile input', () => {
  // Old scanners took 0.5-2.5 s on these inputs; linear scans stay well under 100 ms, even on a busy CI machine.
  const LIMIT = 200;

  it('scans fence lines with tabs and line separators in linear time', () => {
    for (const source of ['```' + '\t'.repeat(1000) + '\u2028x', '~~~' + '\t'.repeat(1000) + '\u2029x']) {
      let html = '';
      expect(timed(() => (html = renderMarkdown(source)))).toBeLessThan(LIMIT);
      expect(html.match(/<p>/g)).toHaveLength(1);
      expect(html).not.toContain('<pre');
    }
  });

  it('scans headings with tabs and line separators in linear time', () => {
    const hostile = '# ' + '\t'.repeat(1000) + 'a\u2028';
    let html = '';
    expect(timed(() => (html = renderMarkdown(hostile)))).toBeLessThan(LIMIT);
    expect(html.match(/<p>/g)).toHaveLength(1);
    expect(html).not.toContain('<h1');
    const long = '# ' + '\t'.repeat(16000) + 'a';
    expect(timed(() => (html = renderMarkdown(long)))).toBeLessThan(LIMIT);
    expect(html).toBe('<h1>a</h1>');
  });

  it('scans list items with spaces and line separators in linear time', () => {
    for (const source of ['- ' + ' '.repeat(16000) + '\u2028', '1. ' + ' '.repeat(16000) + '\u2029x']) {
      let html = '';
      expect(timed(() => (html = renderMarkdown(source)))).toBeLessThan(LIMIT);
      expect(html).not.toContain('<ul');
      expect(html).not.toContain('<ol');
    }
  });

  it('scans long table delimiters with pipes, hyphens, spaces and line separators in linear time', () => {
    for (const source of [
      'a|b\n' + ' '.repeat(16000) + '|',
      'a|b\n' + '|\t'.repeat(8000) + '\u2028-',
      'a|b\n' + '| - '.repeat(8000) + '\u2028',
    ]) {
      let html = '';
      expect(timed(() => (html = renderMarkdown(source)))).toBeLessThan(LIMIT);
      expect(html).not.toContain('<table');
    }
    expect(renderMarkdown('a|b\n| --- | :---: |')).toBe(
      '<table>\n<thead>\n<tr><th>a</th><th align="center">b</th></tr>\n</thead>\n</table>',
    );
  });

  it('scans tags with long names and no closing angle bracket in linear time', () => {
    for (const source of ['<a' + 'a'.repeat(20000), 'x<a' + 'a'.repeat(20000) + 'y']) {
      let html = '';
      expect(timed(() => (html = renderMarkdown(source)))).toBeLessThan(LIMIT);
      expect(html.match(/<p>/g)).toHaveLength(1);
      expect(html).toContain('&#60;a');
      expect(html).not.toContain('<a');
    }
  });

  it('scans unclosed tag runs and keeps allowed HTML state', () => {
    const unclosed = '<a '.repeat(30000);
    let html = '';
    expect(timed(() => (html = renderMarkdown(unclosed)))).toBeLessThan(LIMIT);
    expect(html).toContain('&#60;a');
    expect(renderMarkdown('a <kbd>b', { html: ['kbd'] })).toBe('<p>a <kbd>b</p></kbd>');
    expect(renderMarkdown('Press <kbd>Ctrl</kbd> + <b>K</b>', { html: ['kbd'] })).toBe(
      '<p>Press <kbd>Ctrl</kbd> + &#60;b&#62;K&#60;/b&#62;</p>',
    );
    const title = 'x'.repeat(5000);
    expect(renderMarkdown(`<span title="${title}">y</span>`, { html: ['span'] })).toBe(
      `<p><span title="${title}">y</span></p>`,
    );
  });

  it('scans a line with many trailing spaces that is not a line break in linear time', () => {
    const source = '.' + ' '.repeat(20000) + 'x\nnext';
    let html = '';
    expect(timed(() => (html = renderMarkdown(source)))).toBeLessThan(LIMIT);
    expect(html.match(/<p>/g)).toHaveLength(1);
    expect(html).toContain('\nnext</p>');
  });

  it('scans unclosed smartypants footnote markers in linear time', () => {
    let html = '';
    expect(timed(() => (html = renderMarkdown('[^'.repeat(20000), { smartypants: true })))).toBeLessThan(LIMIT);
    expect(html).toContain('[^');
  });

  it('maps text with long tags and whitespace in linear time', () => {
    const source = '<a' + 'a'.repeat(30000);
    expect(timed(() => mapText(source, (text) => text))).toBeLessThan(LIMIT);
    expect(mapText('a <kbd>x</kbd> b', (text) => text.toUpperCase())).toBe('A <kbd>X</kbd> B');
  });
});

describe('Markdown scanner state', () => {
  it('keeps later renders intact after a mapText callback throws', () => {
    const cases: readonly (readonly [string, string, string])[] = [
      ['hello [a](b) world', '[x](y)', '<p><a href="y">x</a></p>'],
      ['hello [a][r]', '[x][r]\n\n[r]: /p', '<p><a href="/p">x</a></p>'],
      ['hello https://a.dev', 'https://a.dev', '<p><a href="https://a.dev">https://a.dev</a></p>'],
    ];
    for (const [source, markdown, expected] of cases) {
      expect(() =>
        mapText(source, () => {
          throw new Error('boom');
        }),
      ).toThrow('boom');
      expect(renderMarkdown(markdown)).toBe(expected);
    }
  });

  it('keeps rendering working from inside a mapText callback', () => {
    let inner: readonly [string, string] | undefined;
    const mapped = mapText('hello [a](https://a.dev) and https://b.dev', (text) => {
      if (inner === undefined) {
        inner = [
          renderMarkdown('[y](z)'),
          mapText('see [m](n) and https://c.dev', (part) => part.toUpperCase()),
        ];
      }
      return text.toUpperCase();
    });
    expect(mapped).toBe('HELLO [a](https://a.dev) AND https://b.dev');
    expect(inner).toEqual(['<p><a href="z">y</a></p>', 'SEE [m](n) AND https://c.dev']);
  });

  it('renders markdown from a transformInline callback', () => {
    let inner = '';
    const html = renderMarkdown('hello [a](b)', {
      transformInline: (source) =>
        mapText(source, (text) => {
          inner = renderMarkdown('[y](z)');
          return text.toUpperCase();
        }),
    });
    expect(html).toBe('<p>HELLO <a href="b">a</a></p>');
    expect(inner).toBe('<p><a href="z">y</a></p>');
  });

  it('escapes a stray angle bracket inside an HTML block and rejects malformed table delimiters', () => {
    expect(renderMarkdown('<div>\n2 < 3\n</div>', { html: ['div'] })).toBe('<div>\n2 &#60; 3\n</div>');
    expect(renderMarkdown('a|b\n---\u2028|')).not.toContain('<table');
    expect(renderMarkdown('| a | b |\n| --- | x |')).not.toContain('<table');
  });
});
