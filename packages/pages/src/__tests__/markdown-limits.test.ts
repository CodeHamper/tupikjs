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
