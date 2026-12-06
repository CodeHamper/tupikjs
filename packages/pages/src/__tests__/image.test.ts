import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { cloudflareImages, Image, queryLoader } from '../image.js';
import type { ImageProps } from '../image.js';

const base: ImageProps = { src: '/a.jpg', alt: 'A cat', width: 640, height: 480 };
const render = (props: Partial<ImageProps>): string => renderToString(h(Image, { ...base, ...props }));

describe('Image', () => {
  it('renders size, lazy loading and async decoding by default', () => {
    expect(render({})).toBe('<img src="/a.jpg" alt="A cat" width="640" height="480" loading="lazy" decoding="async"/>');
  });

  it('allows an empty alt for decorative images and escapes attributes', () => {
    expect(render({ alt: '' })).toMatch(/ alt[ \/]/);
    const html = render({ alt: '"><script>x</script>', class: 'hero' });

    expect(html).not.toContain('<script>');
    expect(html).toContain('class="hero"');
  });

  it('priority loads eagerly with high fetch priority', () => {
    const html = render({ priority: true });

    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchpriority="high"');
    expect(html).not.toContain('lazy');
  });

  it('builds a srcset and sizes from widths and a loader', () => {
    const html = render({ widths: [320, 640], sizes: '(min-width: 800px) 640px, 100vw', loader: cloudflareImages() });

    expect(html).toContain('srcset="/cdn-cgi/image/width=320,format=auto/a.jpg 320w, /cdn-cgi/image/width=640,format=auto/a.jpg 640w"');
    expect(html).toContain('sizes="(min-width: 800px) 640px, 100vw"');
  });

  it('requires a loader and sensible widths', () => {
    expect(() => render({ widths: [320] })).toThrow('needs a `loader`');
    expect(() => render({ widths: [], loader: queryLoader() })).toThrow('positive whole numbers');
    expect(() => render({ widths: [0], loader: queryLoader() })).toThrow('positive whole numbers');
    expect(() => render({ widths: [1.5], loader: queryLoader() })).toThrow('positive whole numbers');
  });

  it('requires alt to be a string', () => {
    expect(() => render({ alt: undefined as never })).toThrow('`alt` is required');
  });

  it.each(['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', 'vbscript:x', 'data:text/html,<script>', 'data:image.svg'])(
    'refuses src %j',
    (src) => {
      expect(() => render({ src })).toThrow('refusing unsafe src');
    },
  );

  it('accepts data:image, http(s) and relative sources', () => {
    expect(render({ src: 'data:image/png;base64,AAAA' })).toContain('src="data:image/png;base64,AAAA"');
    expect(render({ src: 'https://cdn.dev/a.jpg' })).toContain('src="https://cdn.dev/a.jpg"');
    expect(render({ src: 'a.jpg' })).toContain('src="a.jpg"');
  });
});

describe('loaders', () => {
  it('cloudflareImages uses the origin and strips the leading slash', () => {
    expect(cloudflareImages('https://img.dev/')('/p/a.jpg', 100)).toBe('https://img.dev/cdn-cgi/image/width=100,format=auto/p/a.jpg');
    expect(cloudflareImages()('https://x.dev/a.jpg', 50)).toBe('/cdn-cgi/image/width=50,format=auto/https://x.dev/a.jpg');
  });

  it('queryLoader adds the width and keeps existing queries and fragments', () => {
    expect(queryLoader()('/a.jpg', 320)).toBe('/a.jpg?w=320');
    expect(queryLoader('width')('/a.jpg?v=2#x', 320)).toBe('/a.jpg?v=2&width=320#x');
  });
});
