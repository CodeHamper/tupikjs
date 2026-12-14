import { mkdir, readdir, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

/** What the manifest holds for one image: its intrinsic size, and a `srcset` when narrower files were written. */
export interface ImageSize {
  readonly width: number;
  readonly height: number;
  readonly srcset?: string;
}

/** Image URL to its size, sorted by URL. Plain JSON: the build computes it, the app only reads it. */
export type ImageManifest = Readonly<Record<string, ImageSize>>;

/** The part of an image pipeline this module uses; `sharp` fits it. */
export interface SharpImage {
  metadata(): Promise<{ readonly width?: number | undefined; readonly height?: number | undefined; readonly orientation?: number | undefined }>;
  rotate(): SharpImage;
  resize(options: { readonly width: number; readonly withoutEnlargement?: boolean }): SharpImage;
  toFormat(format: string): SharpImage;
  toFile(file: string): Promise<unknown>;
}

/** `sharp` itself, or anything with the same shape: opens the image file at a path. */
export type SharpLike = (input: string) => SharpImage;

export interface ImageManifestOptions {
  /** Folder to scan, usually the Vite `public` folder. */
  readonly dir: string;
  /** URL the folder is served at (default `/`): `public/img/a.png` is `/img/a.png`. */
  readonly base?: string;
  /** Which files are images (default png, jpg, jpeg, webp, avif, gif and svg), tested against the path inside `dir`. */
  readonly include?: RegExp;
  /**
   * Widths, in pixels, to write narrower copies at. Each image gets a file per width smaller than its own, in
   * `variants`, and a `srcset` that lists them and the original. Default: no copies, sizes only. SVG and GIF are
   * never resized.
   */
  readonly widths?: readonly number[];
  /** Folder inside `dir` for the copies (default `_tupik-images`); add it to `.gitignore`. It is never scanned. */
  readonly variants?: string;
  /** Format of the copies, such as `webp` or `avif` (default: the format of the original). */
  readonly format?: string;
  /** The image library, when it is not the installed `sharp` (a test, another build of it). */
  readonly sharp?: SharpLike;
}

const IMAGE = /\.(?:png|jpe?g|webp|avif|gif|svg)$/i;
/** Formats copied as they are: a vector has no pixels to drop and a resized GIF loses its animation. */
const NOT_RESIZED = /\.(?:svg|gif)$/i;
const DEFAULT_VARIANTS = '_tupik-images';
const MISSING =
  'images: `sharp` is not installed. It is an optional peer of @tupik/pages, used only by @tupik/pages/images at build time: npm install --save-dev sharp';

/**
 * Loads `sharp`, which `@tupik/pages` does not depend on. The specifier is not a literal, so a bundler never tries
 * to include it. `load` is the import, replaceable in a test.
 */
export async function loadSharp(load: (name: string) => Promise<unknown> = (name) => import(name)): Promise<SharpLike> {
  let mod: unknown;
  try {
    mod = await load('sharp');
  } catch (error) {
    throw new Error(MISSING, { cause: error });
  }
  const candidate = typeof mod === 'object' && mod !== null && 'default' in mod ? (mod as { default: unknown }).default : mod;
  if (typeof candidate !== 'function') throw new Error(MISSING);
  return candidate as SharpLike;
}

/** Every file under `folder` as a `/`-separated path relative to it, sorted; `skip` is a top-level folder left out. */
async function filesUnder(folder: string, skip: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (current: string): Promise<void> => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      const name = relative(folder, path).split(sep).join('/');
      if (entry.isDirectory()) {
        if (name !== skip) await walk(path);
      } else if (entry.isFile()) {
        found.push(name);
      }
    }
  };
  await walk(folder);
  return found.sort();
}

/** A path inside the served folder as a URL: each segment percent-encoded, so a name with a space fits a `srcset`. */
function urlOf(base: string, path: string): string {
  return base + path.split('/').map(encodeURIComponent).join('/');
}

async function modifiedAt(file: string): Promise<number | undefined> {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return undefined;
  }
}

/**
 * Reads the intrinsic size of every image under a folder with `sharp`, and with `widths` also writes narrower
 * copies and their `srcset`. Runs in the build (a Vite config, a script), never in the app: the result is plain
 * JSON, shaped as the Markdown `image` option returns it (`image: ({ src }) => manifest[src]`). `sharp` is an
 * optional peer: without it this throws with the command that installs it.
 */
export async function imageManifest(options: ImageManifestOptions): Promise<ImageManifest> {
  const widths = [...new Set(options.widths ?? [])].sort((a, b) => a - b);
  if (widths.some((width) => typeof width !== 'number' || !Number.isSafeInteger(width) || width < 1)) throw new Error('images: `widths` must be positive whole numbers');
  const base = options.base ?? '/';
  if (!base.startsWith('/') || base.startsWith('//')) throw new Error('images: `base` must start with "/"');
  const prefix = base.endsWith('/') ? base : `${base}/`;
  const variants = (options.variants ?? DEFAULT_VARIANTS).replace(/^\/+|\/+$/g, '');
  if (variants === '' || variants.split('/').some((segment) => segment === '.' || segment === '..')) throw new Error('images: `variants` must be a folder name inside `dir`');
  const include = options.include ?? IMAGE;
  let files: string[];
  try {
    files = (await filesUnder(options.dir, variants)).filter((file) => include.test(file));
  } catch (error) {
    throw new Error(`images: could not read the folder "${options.dir}" (${error instanceof Error ? error.message : String(error)})`, { cause: error });
  }
  if (files.length === 0) return {};
  const sharp = options.sharp ?? (await loadSharp());
  const manifest: Record<string, ImageSize> = {};
  for (const file of files) {
    const source = join(options.dir, file);
    let size: { width: number; height: number };
    try {
      const meta = await sharp(source).metadata();
      if (meta.width === undefined || meta.height === undefined) throw new Error('it has no size');
      // EXIF orientations 5 to 8 turn the picture on its side: the browser shows it with the sides swapped.
      size = (meta.orientation ?? 1) >= 5 ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
    } catch (error) {
      throw new Error(`images: could not read "${file}" (${error instanceof Error ? error.message : String(error)})`, { cause: error });
    }
    const narrower = NOT_RESIZED.test(file) ? [] : widths.filter((width) => width < size.width);
    if (narrower.length === 0) {
      manifest[urlOf(prefix, file)] = size;
      continue;
    }
    const dot = file.lastIndexOf('.');
    const extension = options.format ?? file.slice(dot + 1);
    const sourceTime = await modifiedAt(source);
    const candidates: string[] = [];
    for (const width of narrower) {
      const name = `${variants}/${file.slice(0, dot)}-${width}w.${extension}`;
      const target = join(options.dir, name);
      const targetTime = await modifiedAt(target);
      // A copy at least as new as its source is kept: a second build only pays for the images that changed.
      if (targetTime === undefined || sourceTime === undefined || targetTime < sourceTime) {
        await mkdir(dirname(target), { recursive: true });
        try {
          const resized = sharp(source).rotate().resize({ width, withoutEnlargement: true });
          await (options.format === undefined ? resized : resized.toFormat(options.format)).toFile(target);
        } catch (error) {
          throw new Error(`images: could not write "${name}" (${error instanceof Error ? error.message : String(error)})`, { cause: error });
        }
      }
      candidates.push(`${urlOf(prefix, name)} ${width}w`);
    }
    manifest[urlOf(prefix, file)] = { ...size, srcset: [...candidates, `${urlOf(prefix, file)} ${size.width}w`].join(', ') };
  }
  return manifest;
}

export interface TupikImagesOptions extends Omit<ImageManifestOptions, 'dir'> {
  /** Folder to scan, relative to the Vite root (default: the Vite `publicDir`). */
  readonly dir?: string;
}

const VIRTUAL_ID = 'virtual:tupik-pages/images';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/**
 * Vite plugin: `virtual:tupik-pages/images` default-exports the `imageManifest` of the public folder, computed by
 * the build (and by the dev server, again whenever an image is added, changed or removed). The app imports only
 * the JSON, so `sharp` never reaches the server bundle or a Worker.
 */
export function tupikImages(options: TupikImagesOptions = {}): Plugin {
  let dir = options.dir ?? 'public';
  let manifest: Promise<ImageManifest> | undefined;
  const variants = (options.variants ?? DEFAULT_VARIANTS).replace(/^\/+|\/+$/g, '');
  const include = options.include ?? IMAGE;
  return {
    name: 'tupik-pages-images',

    configResolved(config) {
      dir = options.dir === undefined ? config.publicDir : isAbsolute(options.dir) ? options.dir : resolve(config.root, options.dir);
    },

    resolveId(source) {
      return source === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },

    async load(id) {
      if (id !== RESOLVED_ID) return undefined;
      manifest ??= imageManifest({ ...options, dir });
      try {
        return `export default ${JSON.stringify(await manifest)};`;
      } catch (error) {
        // The next load tries again: the missing package may have been installed, the broken file fixed.
        manifest = undefined;
        throw error;
      }
    },

    configureServer(server) {
      const changed = (file: string): void => {
        const inside = relative(dir, file).split(sep).join('/');
        if (inside.startsWith('../') || isAbsolute(inside) || inside === variants || inside.startsWith(`${variants}/`) || !include.test(inside)) return;
        manifest = undefined;
        for (const environment of Object.values(server.environments)) {
          const mod = environment.moduleGraph.getModuleById(RESOLVED_ID);
          if (mod !== undefined) environment.moduleGraph.invalidateModule(mod);
        }
        server.environments.client.hot.send({ type: 'full-reload' });
      };
      for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, changed);
    },
  };
}
