import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { cloudflareImages, fromManifest, Image, queryLoader } from '../image.js';
import type { ImageManifest, ImageProps } from '../image.js';
import type { ImageManifest as BuildImageManifest } from '../images.js';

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

  it('cloudflareImages trims 100k slashes from the origin and the src without touching the rest', () => {
    const many = '/'.repeat(100_000);
    expect(cloudflareImages(`https://img.dev${many}`)(`${many}p//a.jpg?v=/`, 100)).toBe('https://img.dev/cdn-cgi/image/width=100,format=auto/p//a.jpg?v=/');
    expect(cloudflareImages(many)(many, 10)).toBe('/cdn-cgi/image/width=10,format=auto/');
    expect(cloudflareImages('/')('/', 10)).toBe('/cdn-cgi/image/width=10,format=auto/');
  });

  it('queryLoader adds the width and keeps existing queries and fragments', () => {
    expect(queryLoader()('/a.jpg', 320)).toBe('/a.jpg?w=320');
    expect(queryLoader('width')('/a.jpg?v=2#x', 320)).toBe('/a.jpg?v=2&width=320#x');
  });
});

// The shape `virtual:tupik-pages/images` default-exports, as `imageManifest` writes it.
const manifest: ImageManifest = {
  '/img/hero.png': {
    width: 1200,
    height: 600,
    srcset: '/_tupik-images/img/hero-480w.png 480w, /_tupik-images/img/hero-960w.png 960w, /img/hero.png 1200w',
  },
  '/img/logo.svg': { width: 64, height: 64 },
  '/img/my%20photo.jpg': { width: 800, height: 533, srcset: '/_tupik-images/img/my%20photo-480w.jpg 480w, /img/my%20photo.jpg 800w' },
};

describe('Image with the images manifest', () => {
  const image = fromManifest(manifest);

  it('writes the srcset of the manifest as it is, with its size and the sizes prop', () => {
    const html = renderToString(h(Image, { ...image('/img/hero.png'), alt: 'Hero', sizes: '100vw' }));

    expect(html).toBe(
      '<img src="/img/hero.png" alt="Hero" width="1200" height="600" srcset="/_tupik-images/img/hero-480w.png 480w, /_tupik-images/img/hero-960w.png 960w, /img/hero.png 1200w" sizes="100vw" loading="lazy" decoding="async"/>',
    );
  });

  it('gives src, width, height and srcset, and no srcset when the entry has none', () => {
    expect(image('/img/hero.png')).toEqual({ src: '/img/hero.png', ...manifest['/img/hero.png'] });
    expect(image('/img/logo.svg')).toEqual({ src: '/img/logo.svg', width: 64, height: 64 });
    const html = renderToString(h(Image, { ...image('/img/logo.svg'), alt: 'Logo', sizes: '64px' }));
    expect(html).toBe('<img src="/img/logo.svg" alt="Logo" width="64" height="64" loading="lazy" decoding="async"/>');
  });

  it('takes the key as the manifest writes it, percent-encoded', () => {
    expect(renderToString(h(Image, { ...image('/img/my%20photo.jpg'), alt: 'Me' }))).toContain(
      'srcset="/_tupik-images/img/my%20photo-480w.jpg 480w, /img/my%20photo.jpg 800w"',
    );
  });

  it('throws naming the key and some known keys when the image is not in the manifest', () => {
    expect(() => image('/img/missing.png')).toThrow(
      'Image: "/img/missing.png" is not in the images manifest (keys are site paths such as "/img/hero.png", "/img/logo.svg", "/img/my%20photo.jpg")',
    );
    expect(() => fromManifest({})('/a.png')).toThrow('Image: "/a.png" is not in the images manifest (it is empty)');
  });

  it('accepts the manifest type of @tupik/pages/images', () => {
    const built: BuildImageManifest = manifest;
    expect(fromManifest(built)('/img/logo.svg').width).toBe(64);
  });
});

describe('Image srcset prop', () => {
  it('writes a ready srcset with sizes', () => {
    expect(render({ srcset: '/a-320.jpg 320w, /a.jpg 640w', sizes: '50vw' })).toBe(
      '<img src="/a.jpg" alt="A cat" width="640" height="480" srcset="/a-320.jpg 320w, /a.jpg 640w" sizes="50vw" loading="lazy" decoding="async"/>',
    );
  });

  it('keeps sizes out without a srcset, as before', () => {
    expect(render({ sizes: '50vw' })).toBe('<img src="/a.jpg" alt="A cat" width="640" height="480" loading="lazy" decoding="async"/>');
  });

  it('refuses srcset together with widths', () => {
    expect(() => render({ srcset: '/a.jpg 640w', widths: [320], loader: queryLoader() })).toThrow('either `srcset` or `widths`');
  });

  it('refuses an empty candidate', () => {
    expect(() => render({ srcset: '' })).toThrow('`srcset` has an empty candidate');
    expect(() => render({ srcset: '/a.jpg 640w,' })).toThrow('`srcset` has an empty candidate');
  });

  it('refuses a candidate URL that could run script', () => {
    expect(() => render({ srcset: '/a.jpg 320w, javascript:alert(1) 640w' })).toThrow('refusing unsafe src');
  });
});
