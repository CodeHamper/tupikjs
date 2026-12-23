import type { Plugin } from 'vite';

export interface DownloadsPluginOptions {
  /** Runs the collection; defaults to `prebuildDownloads`. */
  readonly collect?: () => unknown;
  /** Object that keeps the "already ran" mark; defaults to `globalThis`. */
  readonly scope?: object;
}

export declare function downloadsPlugin(options?: DownloadsPluginOptions): Plugin;
