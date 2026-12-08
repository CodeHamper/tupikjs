import { describe, expect, it } from 'vitest';
import { renderMarkdown, renderMarkdownWithToc } from '../content.js';

/** Milliseconds `run` takes. */
function timed(run: () => unknown): number {
  const start = performance.now();
  run();
  return performance.now() - start;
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
  };
  for (const [name, source] of Object.entries(hostile)) {
    it(`renders ${name} in linear time`, () => {
      expect(timed(() => renderMarkdownWithToc(source))).toBeLessThan(500);
    });
  }

  it('keeps links, images and emphasis working', () => {
    expect(renderMarkdown('[a](/b "t") ![c](/d.png) **e** __f__ *g* _h_ snake_case_name')).toBe(
      '<p><a href="/b" title="t">a</a> <img src="/d.png" alt="c" loading="lazy" decoding="async"> <strong>e</strong> <strong>f</strong> <em>g</em> <em>h</em> snake_case_name</p>',
    );
    expect(renderMarkdown('__a_b__ and _x_y_')).toBe('<p><strong>a_b</strong> and <em>x_y</em></p>');
  });
});
