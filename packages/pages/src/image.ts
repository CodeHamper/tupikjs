import { h } from 'preact';
import type { VNode } from 'preact';

/** Builds the URL of `src` at `width` pixels. */
export type ImageLoader = (src: string, width: number) => string;

export interface ImageProps {
  readonly src: string;
  /** Alternative text; `""` marks a decorative image. */
  readonly alt: string;
  /** Intrinsic size, so the browser reserves the space and the layout does not shift. */
  readonly width: number;
  readonly height: number;
  /** Above-the-fold image: loads eagerly with high fetch priority instead of lazily. */
  readonly priority?: boolean;
  /** Widths (px) of the `srcset` candidates; needs `loader`. */
  readonly widths?: readonly number[];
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
  return (src, width) => `${origin.replace(/\/+$/, '')}/cdn-cgi/image/width=${width},format=auto/${src.replace(/^\/+/, '')}`;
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
  const { widths, loader, src } = props;
  if (widths === undefined) return undefined;
  if (loader === undefined) throw new Error('Image: `widths` needs a `loader` to build the srcset');
  if (widths.length === 0 || widths.some((width) => !Number.isInteger(width) || width <= 0)) {
    throw new Error('Image: `widths` must be positive whole numbers');
  }
  return widths.map((width) => `${loader(src, width)} ${width}w`).join(', ');
}

/**
 * `<img>` that cannot cause layout shift: `width` and `height` are required. Lazy by default; `priority` makes it
 * eager. `widths` + `loader` (+ `sizes`) produce a `srcset`.
 */
export function Image(props: ImageProps): VNode {
  checkSrc(props.src);
  if (typeof props.alt !== 'string') throw new TypeError('Image: `alt` is required (use "" for a decorative image)');
  const img = h('img', {
    src: props.src,
    alt: props.alt,
    width: props.width,
    height: props.height,
    srcset: srcsetOf(props),
    sizes: props.widths === undefined ? undefined : props.sizes,
    loading: props.priority === true ? 'eager' : 'lazy',
    decoding: 'async',
    fetchpriority: props.priority === true ? 'high' : undefined,
    class: props.class,
  });
  return img as VNode;
}
