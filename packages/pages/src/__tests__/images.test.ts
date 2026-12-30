import { mkdir, mkdtemp, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderMarkdown } from '../content.js';
import { imageManifest, loadSharp, tupikImages } from '../images.js';
import type { SharpLike } from '../images.js';

let root: string;
let dir: string;

/** A real image file of the given size, written with sharp itself. */
async function picture(file: string, width: number, height: number, orientation?: number): Promise<void> {
  await mkdir(join(dir, file, '..'), { recursive: true });
  let image = sharp({ create: { width, height, channels: 3, background: '#3b82f6' } });
  if (orientation !== undefined) image = image.withMetadata({ orientation });
  await image.toFile(join(dir, file));
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'tupik-pages-images-'));
  dir = join(root, 'public');
  await picture('img/hero.png', 1200, 600);
  await picture('img/photo.jpg', 800, 500);
  await picture('img/small.webp', 300, 200);
  await picture('img/turned.jpg', 400, 300, 6);
  await picture('my pics/a b.png', 20, 10);
  await writeFile(join(dir, 'img', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32" viewBox="0 0 64 32"><rect width="64" height="32"/></svg>');
  await writeFile(join(dir, 'robots.txt'), 'User-agent: *');
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('imageManifest with sharp', () => {
  it('reads the intrinsic size of every image under the folder, keyed by its URL', async () => {
    const manifest = await imageManifest({ dir });

    expect(manifest).toEqual({
      '/img/hero.png': { width: 1200, height: 600 },
      '/img/logo.svg': { width: 64, height: 32 },
      '/img/photo.jpg': { width: 800, height: 500 },
      '/img/small.webp': { width: 300, height: 200 },
      '/img/turned.jpg': { width: 300, height: 400 },
      '/my%20pics/a%20b.png': { width: 20, height: 10 },
    });
    expect(Object.keys(manifest)).toEqual(Object.keys(manifest).sort());
  });

  it('puts the URLs under base and reads only what include matches', async () => {
    const manifest = await imageManifest({ dir, base: '/static/', include: /\.png$/ });

    expect(Object.keys(manifest)).toEqual(['/static/img/hero.png', '/static/my%20pics/a%20b.png']);
  });

  it('writes the narrower widths as files and lists them, with the original, in srcset', async () => {
    const manifest = await imageManifest({ dir, widths: [1600, 400, 800] });

    expect(manifest['/img/hero.png']).toEqual({
      width: 1200,
      height: 600,
      srcset: '/_tupik-images/img/hero-400w.png 400w, /_tupik-images/img/hero-800w.png 800w, /img/hero.png 1200w',
    });
    expect(manifest['/img/photo.jpg']?.srcset).toBe('/_tupik-images/img/photo-400w.jpg 400w, /img/photo.jpg 800w');
    expect(manifest['/img/small.webp']).toEqual({ width: 300, height: 200 });
    expect(manifest['/img/logo.svg']).toEqual({ width: 64, height: 32 });
    expect(manifest['/my%20pics/a%20b.png']).toEqual({ width: 20, height: 10 });

    const small = await sharp(join(dir, '_tupik-images', 'img', 'hero-400w.png')).metadata();
    expect([small.width, small.height, small.format]).toEqual([400, 200, 'png']);
    const turned = await sharp(join(dir, '_tupik-images', 'img', 'turned-400w.jpg')).metadata().catch(() => undefined);
    expect(turned).toBeUndefined();
    expect((await readdir(join(dir, '_tupik-images', 'img'))).sort()).toEqual(['hero-400w.png', 'hero-800w.png', 'photo-400w.jpg']);
  });

  it('never reads its own variants as images, and converts them with format', async () => {
    await imageManifest({ dir, widths: [400], format: 'webp', variants: '_v' });
    const manifest = await imageManifest({ dir, widths: [400], format: 'webp', variants: '_v', include: /^(?!_tupik-images\/).*\.(?:png|jpe?g)$/ });

    expect(Object.keys(manifest).some((url) => url.includes('/_v/'))).toBe(false);
    expect(manifest['/img/hero.png']?.srcset).toBe('/_v/img/hero-400w.webp 400w, /img/hero.png 1200w');
    expect((await sharp(join(dir, '_v', 'img', 'hero-400w.webp')).metadata()).format).toBe('webp');
  });

  it('trims 100k slashes around `variants`, and refuses one made only of slashes', async () => {
    const many = '/'.repeat(100_000);
    const manifest = await imageManifest({ dir, widths: [400], format: 'webp', variants: `${many}_v${many}`, include: /^img\/hero\.png$/ });
    expect(manifest['/img/hero.png']?.srcset).toBe('/_v/img/hero-400w.webp 400w, /img/hero.png 1200w');
    for (const variants of ['/', many]) {
      await expect(imageManifest({ dir, variants })).rejects.toThrow('images: `variants` must be a folder name inside `dir`');
    }
  });

  it('keeps a variant that is newer than its source and writes it again when the source changes', async () => {
    const real = sharp as unknown as SharpLike;
    const written: string[] = [];
    const counting: SharpLike = (input) => {
      const wrap = (image: ReturnType<SharpLike>): ReturnType<SharpLike> => ({
        metadata: () => image.metadata(),
        rotate: () => wrap(image.rotate()),
        resize: (options) => wrap(image.resize(options)),
        toFormat: (format) => wrap(image.toFormat(format)),
        toFile: (file) => (written.push(file), image.toFile(file)),
      });
      return wrap(real(input));
    };
    const options = { dir, widths: [500], variants: '_cache', include: /hero\.png$/, sharp: counting };

    await imageManifest(options);
    expect(written).toHaveLength(1);
    await imageManifest(options);
    expect(written).toHaveLength(1);

    const future = new Date(Date.now() + 60_000);
    await utimes(join(dir, 'img', 'hero.png'), future, future);
    await imageManifest(options);
    expect(written).toHaveLength(2);
    expect((await stat(join(dir, '_cache', 'img', 'hero-500w.png'))).size).toBeGreaterThan(0);
  });

  it('refuses bad options and a file sharp cannot read, naming it', async () => {
    await expect(imageManifest({ dir, widths: [0] })).rejects.toThrow('images: `widths` must be positive whole numbers');
    await expect(imageManifest({ dir, base: 'static' })).rejects.toThrow('images: `base` must start with "/"');
    await expect(imageManifest({ dir: join(root, 'missing') })).rejects.toThrow(/^images: could not read the folder /);
    await mkdir(join(root, 'broken'), { recursive: true });
    await writeFile(join(root, 'broken', 'bad.png'), 'not an image');
    await expect(imageManifest({ dir: join(root, 'broken') })).rejects.toThrow(/^images: could not read "bad\.png" \(/);
  });

  it('fails with the install instruction when sharp is not there', async () => {
    await expect(loadSharp(() => Promise.reject(new Error("Cannot find package 'sharp'")))).rejects.toThrow(
      'images: `sharp` is not installed. It is an optional peer of @tupik/pages, used only by @tupik/pages/images at build time: npm install --save-dev sharp',
    );
    await expect(loadSharp(() => Promise.resolve({ default: 7 }))).rejects.toThrow(/`sharp` is not installed/);
    expect(typeof (await loadSharp())).toBe('function');
  });

  it('feeds the Markdown image option as it is', async () => {
    const images = await imageManifest({ dir, widths: [400], include: /hero\.png$/ });
    const html = renderMarkdown('![Hero](/img/hero.png)', { image: ({ src }) => images[src] });

    expect(html).toBe(
      '<p><img src="/img/hero.png" alt="Hero" width="1200" height="600" srcset="/_tupik-images/img/hero-400w.png 400w, /img/hero.png 1200w" loading="lazy" decoding="async"></p>',
    );
  });
});

describe('tupikImages', () => {
  const VIRTUAL = 'virtual:tupik-pages/images';
  const hook = (plugin: ReturnType<typeof tupikImages>, name: 'configResolved' | 'resolveId' | 'load' | 'configureServer') =>
    plugin[name] as unknown as (...args: unknown[]) => unknown;

  it('serves the manifest of the public folder as a virtual module', async () => {
    const plugin = tupikImages({ include: /\.(?:png|svg)$/ });
    hook(plugin, 'configResolved')({ root, publicDir: dir });
    const id = hook(plugin, 'resolveId')(VIRTUAL) as string;
    const code = (await hook(plugin, 'load')(id)) as string;

    expect(hook(plugin, 'resolveId')('other')).toBeUndefined();
    expect(await hook(plugin, 'load')('other')).toBeUndefined();
    expect(code.startsWith('export default ')).toBe(true);
    expect(JSON.parse(code.slice('export default '.length, -1))).toMatchObject({ '/img/hero.png': { width: 1200, height: 600 }, '/img/logo.svg': { width: 64, height: 32 } });
  });

  it('takes a folder relative to the root and reads it once until an image changes', async () => {
    const scans = vi.fn(sharp as unknown as SharpLike);
    const plugin = tupikImages({ dir: 'public/img', base: '/img/', include: /small\.webp$/, sharp: scans });
    hook(plugin, 'configResolved')({ root, publicDir: dir });
    const id = hook(plugin, 'resolveId')(VIRTUAL) as string;
    const listeners: Record<string, (file: string) => void> = {};
    const invalidated: string[] = [];
    const send = vi.fn();
    const environment = { moduleGraph: { getModuleById: (module: string) => ({ id: module }), invalidateModule: (module: { id: string }) => void invalidated.push(module.id) }, hot: { send } };
    hook(plugin, 'configureServer')({ watcher: { on: (event: string, listener: (file: string) => void) => void (listeners[event] = listener) }, environments: { client: environment, ssr: environment } });

    expect(JSON.parse(((await hook(plugin, 'load')(id)) as string).slice('export default '.length, -1))).toEqual({ '/img/small.webp': { width: 300, height: 200 } });
    await hook(plugin, 'load')(id);
    expect(scans).toHaveBeenCalledTimes(1);

    listeners['change']?.(join(root, 'src', 'page.tsx'));
    listeners['change']?.(join(dir, 'img', '_tupik-images', 'small-100w.webp'));
    expect(invalidated).toEqual([]);

    listeners['change']?.(join(dir, 'img', 'small.webp'));
    expect(invalidated).toEqual([id, id]);
    expect(send).toHaveBeenCalledWith({ type: 'full-reload' });
    await hook(plugin, 'load')(id);
    expect(scans).toHaveBeenCalledTimes(2);
    expect(Object.keys(listeners).sort()).toEqual(['add', 'change', 'unlink']);
  });

  it('ignores changes inside `variants` given with 100k slashes around it', () => {
    const many = '/'.repeat(100_000);
    const plugin = tupikImages({ variants: `${many}_v${many}`, include: /\.png$/ });
    hook(plugin, 'configResolved')({ root, publicDir: dir });
    const id = hook(plugin, 'resolveId')(VIRTUAL) as string;
    const listeners: Record<string, (file: string) => void> = {};
    const invalidated: string[] = [];
    const environment = { moduleGraph: { getModuleById: (module: string) => ({ id: module }), invalidateModule: (module: { id: string }) => void invalidated.push(module.id) }, hot: { send: vi.fn() } };
    hook(plugin, 'configureServer')({ watcher: { on: (event: string, listener: (file: string) => void) => void (listeners[event] = listener) }, environments: { client: environment } });

    listeners['change']?.(join(dir, '_v', 'img', 'hero-400w.png'));
    expect(invalidated).toEqual([]);
    listeners['change']?.(join(dir, 'img', 'hero.png'));
    expect(invalidated).toEqual([id]);
  });
});
