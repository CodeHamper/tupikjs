import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Plugin, ResolvedConfig, UserConfig } from 'vite';
import { vi } from 'vitest';
import { tupikPages } from '../vite.js';
import type { TupikPagesOptions } from '../vite.js';

/** What a fixture site default-exports from its server entry. */
export interface FixtureApp {
  readonly fetch: (request: Request) => Response | Promise<Response>;
}

const FACTORY = Symbol.for('tupik.pages.test.app');

export interface BuiltSite {
  /** The output folder: `client`, `server` and `tupik-pages.json` are inside. */
  readonly out: string;
  /** Every message the build logged. */
  readonly logs: string[];
  readonly remove: () => Promise<void>;
}

export interface FixtureSite {
  /** Builds the app when the plugin imports the server entry, so `createPages` registers as it does in a real build. */
  readonly app: () => FixtureApp;
  /** Files of the client build, relative to `client` (`assets/app.js`), as Vite would have written them. */
  readonly client?: Readonly<Record<string, string>>;
  /** The Vite client manifest, written to `client/.vite/manifest.json`. */
  readonly manifest?: unknown;
  readonly base?: string;
}

function call<K extends keyof Plugin>(plugin: Plugin, hook: K, ...args: unknown[]): unknown {
  const value = plugin[hook] as unknown;
  const fn = (typeof value === 'function' ? value : (value as { handler: unknown }).handler) as (...a: unknown[]) => unknown;
  return fn.apply({}, args);
}

/**
 * Runs the build step of the plugin over a fixture: the client and server builds are skipped (their output is
 * written by hand), and the server entry hands back the app of the fixture, built in this process.
 */
export async function buildSite(options: TupikPagesOptions, site: FixtureSite): Promise<BuiltSite> {
  const root = await mkdtemp(join(tmpdir(), 'tupik-pages-build-'));
  const out = join(root, 'dist');
  const remove = (): Promise<void> => rm(root, { recursive: true, force: true });
  try {
    const [plugin] = tupikPages(options);
    if (plugin === undefined) throw new Error('tupikPages returned no plugin');
    call(plugin, 'configResolved', { root, base: site.base ?? '/', command: 'build' } as Partial<ResolvedConfig>);
    const config = call(plugin, 'config', {}, { command: 'build', mode: 'production' }) as UserConfig;
    await mkdir(join(out, 'server'), { recursive: true });
    await writeFile(join(out, 'server', 'server.mjs'), `export default globalThis[Symbol.for('tupik.pages.test.app')]();\n`);
    for (const [file, body] of Object.entries(site.client ?? {})) {
      await mkdir(dirname(join(out, 'client', file)), { recursive: true });
      await writeFile(join(out, 'client', file), body);
    }
    if (site.manifest !== undefined) {
      await mkdir(join(out, 'client', '.vite'), { recursive: true });
      await writeFile(join(out, 'client', '.vite', 'manifest.json'), JSON.stringify(site.manifest));
    }
    const logs: string[] = [];
    const environments = { client: { name: 'client' }, ssr: { name: 'ssr', config: { logger: { info: (message: string) => void logs.push(message) } } } };
    (globalThis as unknown as Record<symbol, unknown>)[FACTORY] = site.app;
    try {
      await config.builder?.buildApp?.({ environments, build: vi.fn() } as never);
    } finally {
      delete (globalThis as unknown as Record<symbol, unknown>)[FACTORY];
    }
    return { out, logs, remove };
  } catch (error) {
    // The output folder is part of what a failed build is asserted on.
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), { out, remove });
  }
}

/** The output folder of a build that failed, to assert on what it left behind. */
export function failedOut(error: unknown): { readonly out: string; readonly remove: () => Promise<void> } {
  return error as { readonly out: string; readonly remove: () => Promise<void> };
}
