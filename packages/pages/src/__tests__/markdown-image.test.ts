import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../content.js';
import type { ImageAttributes, MarkdownImage } from '../content.js';

describe('Markdown image', () => {
  it('leaves the image as it was without the option, and when the callback returns undefined', () => {
    const plain = '<p><img src="/a.png" alt="A" loading="lazy" decoding="async" title="t"></p>';

    expect(renderMarkdown('![A](/a.png "t")')).toBe(plain);
    expect(renderMarkdown('![A](/a.png "t")', { image: () => undefined })).toBe(plain);
    expect(renderMarkdown('![A](/a.png "t")', { image: () => ({}) })).toBe(plain);
  });

  it('adds the returned attributes in a fixed order', () => {
    const html = renderMarkdown('![A](/a.png)', {
      image: () => ({ class: 'hero', sizes: '100vw', srcset: '/a-320.png 320w, /a-640.png 640w', height: 300, width: 640 }),
    });

    expect(html).toBe(
      '<p><img src="/a.png" alt="A" width="640" height="300" srcset="/a-320.png 320w, /a-640.png 640w" sizes="100vw" class="hero" loading="lazy" decoding="async"></p>',
    );
  });

  it('tells the callback the src after the safety check, the alt and the title as plain text', () => {
    const seen: MarkdownImage[] = [];
    renderMarkdown('![a `b`](/a.png "T `x`") ![c][r]\n\n[r]: https://c.dev/c.png', { image: (img) => void seen.push(img) });

    expect(seen).toEqual([
      { src: '/a.png', alt: 'a b', title: 'T x' },
      { src: 'https://c.dev/c.png', alt: 'c' },
    ]);
  });

  it('never calls the callback for an image with an unsafe URL, nor for links', () => {
    let calls = 0;
    const html = renderMarkdown('![x](javascript:alert(1)) [l](/l)', { image: () => ((calls += 1), { width: 1 }) });

    expect(calls).toBe(0);
    expect(html).not.toContain('<img');
  });

  it('writes width and height only as positive whole numbers', () => {
    const sized = (attributes: unknown): string => renderMarkdown('![A](/a.png)', { image: () => attributes as ImageAttributes });
    const plain = '<p><img src="/a.png" alt="A" loading="lazy" decoding="async"></p>';

    expect(sized({ width: 0, height: -3 })).toBe(plain);
    expect(sized({ width: 1.5, height: Number.NaN })).toBe(plain);
    expect(sized({ width: '640', height: '300" onload="x' })).toBe(plain);
    expect(sized({ width: Number.POSITIVE_INFINITY })).toBe(plain);
    expect(sized({ width: 640 })).toBe('<p><img src="/a.png" alt="A" width="640" loading="lazy" decoding="async"></p>');
  });

  it('escapes every value and ignores anything outside the closed list', () => {
    const hostile = (): ImageAttributes =>
      ({ class: 'a" onerror="x', sizes: '"><script>', onerror: 'x()', style: 'x', src: 'javascript:x', alt: 'z' }) as ImageAttributes;

    expect(renderMarkdown('![A](/a.png)', { image: hostile })).toBe(
      '<p><img src="/a.png" alt="A" sizes="&#34;&#62;&#60;script&#62;" class="a&#34; onerror=&#34;x" loading="lazy" decoding="async"></p>',
    );
    expect(renderMarkdown('![A](/a.png)', { image: () => ({ class: 7 }) as unknown as ImageAttributes })).toBe(
      '<p><img src="/a.png" alt="A" loading="lazy" decoding="async"></p>',
    );
  });

  it('drops a srcset with a candidate URL the renderer would refuse', () => {
    const withSet = (srcset: string): string => renderMarkdown('![A](/a.png)', { image: () => ({ srcset }) });
    const plain = '<p><img src="/a.png" alt="A" loading="lazy" decoding="async"></p>';

    expect(withSet('javascript:x 1x')).toBe(plain);
    expect(withSet('/ok.png 1x, //evil.example/a.png 2x')).toBe(plain);
    expect(withSet('/ok.png 1x, data:image/png;base64,AAAA 2x')).toBe(plain);
    expect(withSet('/ok.png nonsense')).toBe(plain);
    expect(withSet('')).toBe(plain);
    expect(withSet('/ok.png, https://cdn.dev/a.png 2x,/b.png 1.5x')).toContain('srcset="/ok.png, https://cdn.dev/a.png 2x,/b.png 1.5x"');
  });

  it('writes loading only as eager, which drops lazy', () => {
    expect(renderMarkdown('![A](/a.png)', { image: () => ({ loading: 'eager' }) })).toBe(
      '<p><img src="/a.png" alt="A" loading="eager" decoding="async"></p>',
    );
    expect(renderMarkdown('![A](/a.png)', { image: () => ({ loading: 'auto' }) as unknown as ImageAttributes })).toBe(
      '<p><img src="/a.png" alt="A" loading="lazy" decoding="async"></p>',
    );
  });

  it('passes the same context transformInline gets', () => {
    const calls: [string, boolean, string | undefined, string | undefined][] = [];
    renderMarkdown('# ![h](/h.png)\n\n![p](/p.png)', {
      path: 'a/b.md',
      slug: 'b',
      image: (img, context) => void calls.push([img.src, context.heading, context.path, context.slug]),
    });

    expect(calls).toEqual([
      ['/h.png', true, 'a/b.md', 'b'],
      ['/p.png', false, 'a/b.md', 'b'],
    ]);
  });
});
