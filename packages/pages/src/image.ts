import { h } from 'preact';
import type { VNode } from 'preact';
import { trimLeadingSlashes, trimTrailingSlashes } from './slashes.js';

/** Builds the URL of `src` at `width` pixels. */
export type ImageLoader = (src: string, width: number) => string;

/** What the images manifest holds for one image: its intrinsic size, and a `srcset` when narrower files were written. */
export interface ImageSize {
  readonly width: number;
  readonly height: number;
  readonly srcset?: string;
}

/**
 * Image URL to its size, sorted by URL: what `virtual:tupik-pages/images` default-exports. Plain JSON: the build
 * computes it (`@tupik/pages/images`), the app only reads it.
 */
export type ImageManifest = Readonly<Record<string, ImageSize>>;

/** The props `fromManifest` fills for one image; spread them into `Image` and add `alt` (and `sizes`). */
export interface ManifestImageProps {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly srcset?: string;
}

export interface ImageProps {
  readonly src: string;
  /** Alternative text; `""` marks a decorative image. */
  readonly alt: string;
  /** Intrinsic size, so the browser reserves the space and the layout does not shift. */
  readonly width: number;
  readonly height: number;
  /** Above-the-fold image: loads eagerly with high fetch priority instead of lazily. */
  readonly priority?: boolean;
  /** Widths (px) of the `srcset` candidates; needs `loader`. Not with `srcset`. */
  readonly widths?: readonly number[];
  /**
   * A ready `srcset` (`"/a-480w.jpg 480w, /a.jpg 960w"`), written as it is, such as the one of the images manifest
   * (see `fromManifest`). Not with `widths`. Every candidate URL goes through the same check as `src`.
   */
  readonly srcset?: string;
  /** Written only with a `srcset` (from `srcset` or from `widths`). */
  readonly sizes?: string;
  readonly loader?: ImageLoader;
  readonly class?: string;
}

const UNSAFE = /^(?:javascript|vbscript|data):/i;

/** Throws for a `src` that could run script: `javascript:`, `vbscript:` and `data:` other than `data:image/*`. */
function checkSrc(src: string): void {
  // eslint-disable-next-line no-control-regex
  const bare = src.replace(/[\u0000- \u007f]/g, '');
  if (UNSAFE.test(bare) && !/^data:image\//i.test(bare)) throw new Error(`Image: refusing unsafe src "${src.slice(0, 40)}"`);
}

/** Loader for Cloudflare Image Resizing: `/cdn-cgi/image/width=W,format=auto/<src>`, optionally on another `origin`. */
export function cloudflareImages(origin = ''): ImageLoader {
  return (src, width) => `${trimTrailingSlashes(origin)}/cdn-cgi/image/width=${width},format=auto/${trimLeadingSlashes(src)}`;
}

/** Loader that adds the width as a query parameter (`?w=640`), for servers that resize on request. */
export function queryLoader(param = 'w'): ImageLoader {
  return (src, width) => {
    const hash = src.indexOf('#');
    const base = hash === -1 ? src : src.slice(0, hash);
    const fragment = hash === -1 ? '' : src.slice(hash);
    return `${base}${base.includes('?') ? '&' : '?'}${encodeURIComponent(param)}=${width}${fragment}`;
  };
}

function srcsetOf(props: ImageProps): string | undefined {
  const { widths, loader, src, srcset } = props;
  if (srcset !== undefined) {
    if (widths !== undefined) throw new Error('Image: pass either `srcset` or `widths`, not both');
    const candidates = srcset.split(',').map((candidate) => candidate.trim());
    if (candidates.some((candidate) => candidate === '')) throw new Error('Image: `srcset` has an empty candidate');
    for (const candidate of candidates) checkSrc(candidate.split(/\s+/)[0] ?? '');
    return srcset;
  }
  if (widths === undefined) return undefined;
  if (loader === undefined) throw new Error('Image: `widths` needs a `loader` to build the srcset');
  if (widths.length === 0 || widths.some((width) => !Number.isInteger(width) || width <= 0)) {
    throw new Error('Image: `widths` must be positive whole numbers');
  }
  return widths.map((width) => `${loader(src, width)} ${width}w`).join(', ');
}

/**
 * Reads images from the manifest of `@tupik/pages/images` (`import images from 'virtual:tupik-pages/images'`): the
 * returned function gives the `src`, `width`, `height` and, when the build wrote narrower copies, the `srcset` of
 * one image, to spread into `Image`:
 *
 * ```tsx
 * const image = fromManifest(images);
 * <Image {...image('/img/hero.png')} alt="…" sizes="100vw" />
 * ```
 *
 * Why a helper and a `srcset` prop, and not the manifest as a prop of `Image`: `Image` keeps one shape, with
 * `width` and `height` required, whether the size comes from the manifest, a CMS or a literal; and the lookup fails
 * where the key is written. A key the manifest does not have throws, naming it: keys are site paths, percent-encoded
 * per segment, as `imageManifest` writes them (`public/img/hero.png` is `/img/hero.png`).
 */
export function fromManifest(manifest: ImageManifest): (src: string) => ManifestImageProps {
  return (src) => {
    const entry = Object.hasOwn(manifest, src) ? manifest[src] : undefined;
    if (entry === undefined) {
      const keys = Object.keys(manifest);
      const known = keys.length === 0 ? 'it is empty' : `keys are site paths such as ${keys.slice(0, 3).map((key) => JSON.stringify(key)).join(', ')}`;
      throw new Error(`Image: ${JSON.stringify(src)} is not in the images manifest (${known})`);
    }
    const { width, height, srcset } = entry;
    return srcset === undefined ? { src, width, height } : { src, width, height, srcset };
  };
}

/**
 * `<img>` that cannot cause layout shift: `width` and `height` are required. Lazy by default; `priority` makes it
 * eager. `widths` + `loader` (+ `sizes`) build a `srcset`; `srcset` (+ `sizes`) takes a ready one, for example from
 * the images manifest through `fromManifest`. Without either, no `srcset` or `sizes` is written.
 */
export function Image(props: ImageProps): VNode {
  checkSrc(props.src);
  if (typeof props.alt !== 'string') throw new TypeError('Image: `alt` is required (use "" for a decorative image)');
  const srcset = srcsetOf(props);
  const img = h('img', {
    src: props.src,
    alt: props.alt,
    width: props.width,
    height: props.height,
    srcset,
    sizes: srcset === undefined ? undefined : props.sizes,
    loading: props.priority === true ? 'eager' : 'lazy',
    decoding: 'async',
    fetchpriority: props.priority === true ? 'high' : undefined,
    class: props.class,
  });
  return img as VNode;
}
