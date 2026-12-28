import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isRunnableDevEnvironment, normalizePath } from 'vite';
import type { EnvironmentOptions, Manifest, Plugin, ResolvedConfig } from 'vite';
import { auditManifest, describeClassified } from './audit.js';
import type { AuditRoute } from './audit.js';
import { bytesTable, checkedBudgets, measurePages, overBudget, pageLinks } from './build-report.js';
import type { PageBudgets, PageLinks } from './build-report.js';
import { buildFingerprint, filesHash, isInside, openPrerenderCache } from './incremental.js';
import type { PrerenderCache } from './incremental.js';
import { clearLlms, llmsEntries, llmsFiles } from './llms.js';
import type { PageAssets } from './render.js';
import { toWebRequest, writeWebResponse } from './node-http.js';
import { assertDistinctFiles, checkLinks, islandPreloads, islandsOf, outputFile, renderNotFound, renderStaticEach, withBase, withModulePreloads } from './prerender.js';
import {
  auditRenders,
  clearPrerender,
  collectAuditRoutes,
  collectBuildFiles,
  collectPrerenderEntries,
  hasNotFoundPage,
  htmlFilesLayout,
  recordAuditRender,
  setAuditMode,
} from './prerender-registry.js';
import type { BuildFilePage, CheckLinksOptions, ClientManifest, StaticFile } from './prerender.js';
import { clearRenderMemo, enableRenderMemo } from './render-memo.js';
import { routeTypes } from './route-types.js';
import { auditSeo, formatSeoFindings, validateSeoOptions } from './seo-audit.js';
import type { SeoAuditOptions, SeoSeverity } from './seo-audit.js';
import { PhaseTimer, formatTimings } from './timings.js';

export type { PageBudgets } from './build-report.js';
export type { SeoFinding, SeoRule, SeoSeverity } from './seo-audit.js';
export type { AuditForm, AuditIsland, AuditManifest, ClassifiedProp, ManifestRoute, RouteBytes, RouteCache } from './audit.js';

export interface TupikPagesOptions {
  /** Server entry, which default-exports `{ fetch }` (default `src/server.ts`). */
  readonly server?: string;
  /** Client entry that hydrates islands (default `src/client.ts`). */
  readonly client?: string;
  /** Build output folder; the client goes to `<outDir>/client`, the server to `<outDir>/server` (default `dist`). */
  readonly outDir?: string;
  /**
   * Runtime the server bundle targets: `node`, or `workers` for edge runtimes such as Cloudflare Workers. `static`
   * is a site with no server: every page must declare `prerender` and none may take a form post, or the build fails
   * listing the pages; `<outDir>/client` is then the whole site and `<outDir>/server` is removed after the prerender.
   */
  readonly target?: 'node' | 'workers' | 'static';
  /**
   * After the build, render the pages that declare `prerender` into `<outDir>/client` as static HTML. On by default
   * for `node`; for `workers`, turn it on when the server bundle also loads in Node. Always on for `static`.
   */
  readonly prerender?: boolean;
  /**
   * How many pages the prerender renders at once (default 1, one after the other). Each file is written as soon
   * as it is rendered, so the build holds at most this many pages in memory. A higher number helps when loaders
   * wait on I/O (an API, a database); the loaders of different pages then run interleaved.
   */
  readonly prerenderConcurrency?: number;
  /**
   * Dev server only: keep the HTML of every content file whose content did not change, so editing one Markdown
   * file of a large collection renders that file and not the whole collection (default true). The memo is keyed by
   * the content of each file and the settings of its collection, kept while only Markdown files change and dropped
   * when any other file changes. A collection with a custom `render` or a callback in `markdown` takes part only
   * with a `cacheKey`. A build never uses it.
   */
  readonly renderMemo?: boolean;
  /**
   * Resolve `react`, `react-dom` and the React JSX runtimes to `preact/compat`, so a component library written for
   * React renders through Preact, on the server and in islands. Default false: no alias is added. The alias only
   * reaches code Vite bundles: with `target: 'node'`, list the React packages in `ssr.noExternal`; `workers`
   * already bundles everything. `preact/compat` covers the classic React API (hooks, context, refs, portals,
   * `forwardRef`, `memo`); a library that needs Server Components, streaming or data-fetching Suspense does not work.
   */
  readonly reactCompat?: boolean;
  /**
   * Write a declaration file with the routes of the page files, so `href` from `@tupik/pages` only takes a route
   * that exists and checks its parameters. Default false: nothing is written. `true` reads the `.tsx` files of
   * `src/pages` and writes `src/tupik-routes.d.ts`; see `RouteTypesOptions`. The file is written when a build or
   * the dev server starts, and again in dev when a page file is added or removed; a file that would not change is
   * not touched.
   */
  readonly routeTypes?: boolean | RouteTypesOptions;
  /**
   * The audit of what pages show. Every build that prerenders writes `<outDir>/tupik-pages.json`: per page route, its
   * `access` rule, how it is served (`mode`: `static` or `dynamic`), the `cache` it sends, the data classes of its
   * props, the forms it takes and, for the pages the build rendered, their islands and their bytes. The options here
   * turn findings into errors.
   */
  readonly audit?: AuditOptions;
  /**
   * Most bytes one prerendered page may send, per kind: `{ html, css, js }`, each a whole number of bytes on disk
   * (not compressed). The build fails after the prerender when a page is over, naming the page and the kind. The
   * build prints the bytes of every route with or without budgets. Default: no limit.
   */
  readonly budgets?: PageBudgets;
  /**
   * Fail the build when a prerendered page links to a page or to an `id` that the build did not write. Checked: every
   * `href` that starts with `/` or `#`; a page is found by its path (with or without the trailing slash) or by its
   * output file, and a fragment must be an `id` of the page it points at. The error lists each `page -> href` once.
   * Not checked: other origins and schemes (`https:`, `mailto:`, `tel:`, `data:`, `javascript:`, `//host`), relative
   * links, links to a file with an extension other than `.html` or `.md` (assets), and the fragment of a link to a
   * page rendered per request. A link to an app route that is not a page (an API route) is reported as missing.
   * Default false. Cost: every prerendered file is kept in memory until the check passes, and only then written, so
   * a failed check writes no page; without it each file is written as soon as it is rendered.
   */
  readonly checkLinks?: boolean;
  /**
   * Audit the prerendered pages with `auditSeo` and print what it finds: title, description, language, headings, `alt`,
   * canonical and Open Graph tags, JSON-LD, internal links and placeholder text. `true` only reports; `{ failOn }`
   * also fails the build, and then no page is written. Default false. Cost: every prerendered file is kept in memory
   * until the audit ends, as with `checkLinks`.
   */
  readonly seo?: boolean | SeoBuildOptions;
  /**
   * After the prerender, write the llms files of the collections declared with `llms` (`defineCollection({ llms })`)
   * to `<outDir>/client`: `llms.txt` (one line per entry), `llms-full.txt` (every body) and one
   * `llms/<base>/<slug>.md` per entry. Nothing is written when no collection recorded an entry. A page or a
   * `staticPaths` file with the same output path fails the build. Default false.
   */
  readonly llms?: boolean;
  /**
   * Write a `<link rel="modulepreload">` into each prerendered page for the chunks of the islands that page renders:
   * the chunk of each island and the chunks it imports statically, each once, in the order the page uses them, right
   * before `</head>`. The browser then fetches them while it parses the page, instead of after the client entry ran.
   * An island that hydrates late (`idle`, `visible`, `media`) is preloaded too. The chunks come from the client
   * manifest, so only a build writes the links (not the dev server, nor a page rendered per request), and an island
   * without a chunk of its own (an eager glob) adds none. A page with islands and no `</head>` (a custom `document`)
   * fails the build, naming the page. Default false: the pages are written exactly as without the option.
   */
  readonly preloadIslands?: boolean;
  /**
   * Reuse the prerendered pages of the last build that did not change. Default false: every page renders. `true`
   * keeps the cache in `<outDir>/.tupik-cache`; a string is the cache folder, relative to the Vite root, for a CI
   * that restores it between runs. The folder must be outside `<outDir>/client` and `<outDir>/server`.
   *
   * A page is reused only when all of this holds, and renders otherwise:
   * - it declares `prerenderKey` (`definePage`), and the key is the one it had in the last build;
   * - the fingerprint of the build is the same: every file of the server bundle, the client manifest, the lock file,
   *   the version of `@tupik/pages`, the Node.js version and the base path;
   * - the stored page is intact (its hash matches).
   *
   * So a change to any page, layout, component, option or content the bundle imports renders every page, and only
   * data read from outside the bundle (a file read by a loader, a CMS, a database) is decided per page, by its key.
   * What the key does not stand for is not seen: a page whose data changed under the same key keeps its old HTML.
   * A path of `staticPaths`, `404.html` and the files generated after the pages are always produced again. A reused
   * page is the same bytes as a rendered one in every other step of the build (`checkLinks`, `budgets`, the audit
   * manifest, `preloadIslands`, `sitemap.xml`). To render everything, delete the cache folder.
   */
  readonly incremental?: boolean | string;
  /**
   * Print one line after the build with the time of each phase: `client` and `server` (the Vite builds), and
   * `prerender` with its steps `import` (the server entry is loaded and the pages listed), `render` (each page is
   * rendered and written as it is done), `write` (the files that follow the pages: llms and links) and `audit` (the
   * audit manifest, the bytes and the budgets). The line goes to the build log, through the logger of Vite. Default
   * false: nothing is measured or printed.
   */
  readonly timings?: boolean;
  /**
   * Source maps of the client build. `true` writes a `.map` next to each script, with the `sourceMappingURL` comment
   * the browser follows; `'hidden'` writes the same files without the comment, to send to an error collector. A map
   * holds the source code (`sourcesContent`), and `<outDir>/client` is what gets published: with either value, delete
   * the `.map` files before the deploy unless the source may be public. Left out, `build.sourcemap` of the Vite config
   * decides, which is off by default. The server build is not changed.
   */
  readonly sourcemap?: boolean | 'hidden';
}

/** The `seo` option: which rules run, on which pages, and what fails the build. */
export interface SeoBuildOptions extends Pick<SeoAuditOptions, 'rules' | 'exclude'> {
  /** `error` fails on a finding of severity `error`; `warning`, on any finding. Default: findings are only printed. */
  readonly failOn?: SeoSeverity;
}

export interface AuditOptions {
  /**
   * Fail when a props field classified `pii` or `health` is passed to an island: island props are written into the
   * HTML as public JSON. The build fails after the prerender, listing every case; the dev server answers such a page
   * with a 500 that names the island and the field. Default false: the manifest lists the cases and nothing fails.
   * Only rendered pages are checked: at build time the prerendered ones, in dev every page you open.
   */
  readonly failOnClassifiedIslandProps?: boolean;
}

/** Where `routeTypes` reads the pages and writes the declaration file; paths are relative to the Vite root. */
export interface RouteTypesOptions {
  /** The pages folder (default `src/pages`). */
  readonly pages?: string;
  /** The declaration file to write (default `src/tupik-routes.d.ts`). Keep it inside the `include` of the tsconfig. */
  readonly file?: string;
  /** Extensions of the page files, the ones the `import.meta.glob` of the app matches (default `['.tsx']`). */
  readonly extensions?: readonly string[];
}

/**
 * `react*` ids and the `preact` entry that stands for each, matched as whole ids so `react-router` keeps its name.
 * Every replacement is in the export map of preact 10.
 */
const REACT_COMPAT_ALIAS: readonly { readonly find: RegExp; readonly replacement: string }[] = [
  { find: /^react$/, replacement: 'preact/compat' },
  { find: /^react-dom$/, replacement: 'preact/compat' },
  { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
  { find: /^react-dom\/server$/, replacement: 'preact/compat/server' },
  { find: /^react-dom\/test-utils$/, replacement: 'preact/test-utils' },
  { find: /^react\/jsx-runtime$/, replacement: 'preact/compat/jsx-runtime' },
  { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/compat/jsx-dev-runtime' },
];

const TARGETS: readonly string[] = ['node', 'workers', 'static'];

/** Content files: a change to one keeps the render memo, since each render is keyed by the content of its file. */
const MARKDOWN_FILE = /\.(?:md|markdown)$/i;

/** The assets module the server entry imports: `virtual:tupik-pages/assets`. */
const VIRTUAL_ID = 'virtual:tupik-pages/assets';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/** What the dev server entry must default-export. */
interface ServerModule {
  readonly default?: { readonly fetch: (request: Request) => Response | Promise<Response> };
}

/**
 * Vite plugin for Tupik Pages: Preact JSX through oxc, a client build that hydrates islands, a server
 * build (`dist/server/server.mjs`), `virtual:tupik-pages/assets` for the server entry, and a dev
 * middleware that runs the server entry on every request the Vite internals did not answer.
 */
export function tupikPages(options: TupikPagesOptions = {}): Plugin[] {
  const serverEntry = options.server ?? 'src/server.ts';
  const clientEntry = options.client ?? 'src/client.ts';
  const outDir = options.outDir ?? 'dist';
  const target = options.target ?? 'node';
  if (!TARGETS.includes(target)) throw new Error(`tupik-pages: \`target\` must be one of ${TARGETS.join(', ')}`);
  if (target === 'static' && options.prerender === false) {
    throw new Error('tupik-pages: `target: "static"` is the prerendered site, so `prerender` cannot be false');
  }
  const prerender = options.prerender ?? target !== 'workers';
  const prerenderConcurrency = options.prerenderConcurrency ?? 1;
  if (typeof prerenderConcurrency !== 'number' || !Number.isSafeInteger(prerenderConcurrency) || prerenderConcurrency < 1) {
    throw new Error('tupik-pages: `prerenderConcurrency` must be a positive whole number');
  }

  if (options.timings !== undefined && typeof options.timings !== 'boolean') {
    throw new Error('tupik-pages: `timings` must be true or false');
  }

  if (options.sourcemap !== undefined && typeof options.sourcemap !== 'boolean' && options.sourcemap !== 'hidden') {
    throw new Error("tupik-pages: `sourcemap` must be true, false or 'hidden'");
  }

  if (options.incremental !== undefined && typeof options.incremental !== 'boolean' && (typeof options.incremental !== 'string' || options.incremental === '')) {
    throw new Error('tupik-pages: `incremental` must be true, false or the path of the cache folder');
  }
  const timings = options.timings === true;
  const cacheDir = options.incremental === undefined || options.incremental === false ? undefined : options.incremental === true ? `${outDir}/.tupik-cache` : options.incremental;

  const routeTypesSettings = resolveRouteTypes(options.routeTypes);
  const failOnClassifiedIslandProps = options.audit?.failOnClassifiedIslandProps === true;
  const budgets = checkedBudgets(options.budgets);
  const seo = resolveSeo(options.seo);

  let command: 'build' | 'serve' | undefined;
  let root = process.cwd();
  let base = '/';

  /** The write of this build or dev server start: the client and the server environment share one. */
  let routeTypesWritten: Promise<void> | undefined;

  /** The dev asset URLs: the Vite client on every page, the hydrating client entry on island pages. */
  const devAssets = (): PageAssets => ({
    always: [withBase(base, '/@vite/client')],
    scripts: [withBase(base, '/' + entryPath(clientEntry))],
  });

  /** The built asset URLs, read back from the client manifest the client build just wrote. */
  const buildAssets = async (): Promise<PageAssets> => {
    let manifest: Manifest;
    try {
      const raw = await readFile(resolve(root, outDir, 'client', '.vite', 'manifest.json'), 'utf8');
      manifest = JSON.parse(raw) as Manifest;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`tupik-pages: could not read the client manifest (${reason}); build the client environment before the server`);
    }
    const chunk = entryChunk(manifest, clientEntry);
    if (chunk === undefined) throw new Error(`tupik-pages: the client manifest has no chunk for ${clientEntry}`);
    const assets: { scripts: string[]; styles?: string[] } = { scripts: [withBase(base, '/' + chunk.file)] };
    if (chunk.css !== undefined && chunk.css.length > 0) {
      assets.styles = chunk.css.map((file) => withBase(base, '/' + file));
    }
    return assets;
  };

  const ssr: EnvironmentOptions = {
    build: {
      outDir: `${outDir}/server`,
      rollupOptions: { input: { server: serverEntry }, output: { entryFileNames: '[name].mjs' } },
    },
  };
  if (target === 'workers') {
    ssr.resolve = { noExternal: true, conditions: ['workerd', 'worker', 'browser', 'import', 'default'] };
  }

  const plugin: Plugin = {
    name: 'tupik-pages',

    config(_config, env) {
      command = env.command;
      return {
        // Pages are served by the server entry: no SPA fallback rewriting URLs to /index.html.
        appType: 'custom',
        oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
        resolve: { dedupe: ['preact'], ...(options.reactCompat === true ? { alias: REACT_COMPAT_ALIAS.map((entry) => ({ ...entry })) } : {}) },
        environments: {
          client: {
            build: {
              outDir: `${outDir}/client`,
              manifest: true,
              ...(options.sourcemap === undefined ? {} : { sourcemap: options.sourcemap }),
              rollupOptions: { input: clientEntry },
            },
          },
          ssr,
        },
        builder: {
          buildApp: async (builder) => {
            const client = builder.environments.client;
            const server = builder.environments.ssr;
            if (client === undefined || server === undefined) {
              throw new Error('tupik-pages: the builder has no client or ssr environment');
            }
            const timer = timings ? new PhaseTimer() : undefined;
            timer?.stage('client');
            await builder.build(client);
            timer?.stage('server');
            await builder.build(server);
            timer?.stage();
            if (prerender) {
              await writePrerendered(resolve(root, outDir), {
                ...(timer === undefined ? {} : { timer }),
                concurrency: prerenderConcurrency,
                log: (message) => server.config.logger.info(message),
                failOnClassifiedIslandProps,
                budgets,
                checkLinks: options.checkLinks === true,
                ...(seo === undefined ? {} : { seo }),
                llms: options.llms === true,
                preloadIslands: options.preloadIslands === true,
                base,
                staticSite: target === 'static',
                root,
                ...(cacheDir === undefined ? {} : { cacheDir: resolve(root, cacheDir) }),
              });
            }
            timer?.stage();
            if (timer !== undefined) server.config.logger.info(formatTimings(timer.phases()));
          },
        },
      };
    },

    configResolved(config: ResolvedConfig) {
      root = config.root;
      base = config.base;
      command = config.command;
    },

    buildStart() {
      if (routeTypesSettings === undefined) return undefined;
      routeTypesWritten ??= writeRouteTypes(root, routeTypesSettings);
      return routeTypesWritten;
    },

    resolveId(source) {
      return source === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },

    async load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const assets = command === 'serve' ? devAssets() : await buildAssets();
      return `export default ${JSON.stringify(assets)};`;
    },

    configureServer(server) {
      // A fresh memo per dev server: the settings of the collections may differ from the last run.
      if (options.renderMemo !== false) enableRenderMemo();
      // The page renders of this process read the mode: a classified value passed to an island fails that render.
      setAuditMode(failOnClassifiedIslandProps ? 'fail' : 'off');
      if (routeTypesSettings !== undefined) {
        const settings = routeTypesSettings;
        const pagesDir = resolve(server.config.root, settings.pages) + sep;
        // One scan at a time, each after the last: the file on disk ends as the pages folder is.
        let last: Promise<void> = Promise.resolve();
        const refresh = (file: string): void => {
          if (!resolve(file).startsWith(pagesDir) || !settings.extensions.some((extension) => file.endsWith(extension))) return;
          last = last
            .then(() => writeRouteTypes(server.config.root, settings))
            .catch((error: unknown) => server.config.logger.error(`[tupik-pages] ${error instanceof Error ? error.message : String(error)}`));
        };
        server.watcher.on('add', refresh);
        server.watcher.on('unlink', refresh);
      }
      return () => {
        server.middlewares.use(async (req, res) => {
          try {
            const ssrEnv = server.environments.ssr;
            if (!isRunnableDevEnvironment(ssrEnv)) {
              throw new Error('tupik-pages: the ssr environment is not runnable');
            }
            const mod = await ssrEnv.runner.import<ServerModule>(entryUrl(server.config.root, serverEntry));
            const handler = mod.default;
            if (handler === undefined || typeof handler.fetch !== 'function') {
              throw new Error(`tupik-pages: ${serverEntry} must default-export { fetch }`);
            }
            const response = await handler.fetch(toWebRequest(req));
            await writeWebResponse(res, response);
          } catch (error) {
            if (error instanceof Error) server.ssrFixStacktrace(error);
            const message = error instanceof Error ? error.message : String(error);
            server.config.logger.error(`[tupik-pages] ${message}`, error instanceof Error ? { error } : {});
            if (res.headersSent || res.writableEnded) {
              res.destroy();
              return;
            }
            res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
            res.end(message);
          }
        });
      };
    },

    hotUpdate(options) {
      if (this.environment.name !== 'ssr') return;
      // The declaration file this plugin writes: no module imports it, and the page that changed already reloads.
      if (routeTypesSettings !== undefined && normalizePath(options.file) === normalizePath(resolve(root, routeTypesSettings.file))) return;
      // Code may change how every file renders; a Markdown file only changes its own render, which the memo keys by content.
      if (!MARKDOWN_FILE.test(options.file)) clearRenderMemo();
      const client = options.server.environments.client;
      // A file the client also serves is handled by the normal client HMR; the server re-imports on
      // the next request either way. Everything else only exists on the server, so reload the page.
      if (client.moduleGraph.getModulesByFile(options.file)?.size) return;
      client.hot.send({ type: 'full-reload' });
    },
  };
  return [plugin];
}

/** The `seo` option, checked when the config loads: a wrong rule name fails before the build. */
function resolveSeo(option: boolean | SeoBuildOptions | undefined): SeoBuildOptions | undefined {
  if (option === undefined || option === false) return undefined;
  if (option === true) return {};
  if (typeof option !== 'object' || option === null) throw new Error('tupik-pages: `seo` must be true, false or an object');
  validateSeoOptions(option, 'tupik-pages: `seo`');
  if (option.failOn !== undefined && option.failOn !== 'error' && option.failOn !== 'warning') {
    throw new Error('tupik-pages: `seo.failOn` must be "error" or "warning"');
  }
  return option;
}

interface RouteTypesSettings {
  readonly pages: string;
  readonly file: string;
  readonly extensions: readonly string[];
}

function resolveRouteTypes(option: boolean | RouteTypesOptions | undefined): RouteTypesSettings | undefined {
  if (option === undefined || option === false) return undefined;
  const given = option === true ? {} : option;
  const file = given.file ?? 'src/tupik-routes.d.ts';
  if (!/\.d\.[cm]?ts$/.test(file)) throw new Error('tupik-pages: `routeTypes.file` must end in .d.ts');
  const extensions = given.extensions ?? ['.tsx'];
  if (!Array.isArray(extensions) || extensions.length === 0 || extensions.some((extension) => typeof extension !== 'string' || !/^\.[^/\\]+$/.test(extension))) {
    throw new Error('tupik-pages: `routeTypes.extensions` must be a list such as [".tsx"]');
  }
  return { pages: given.pages ?? 'src/pages', file, extensions: [...extensions] };
}

/** Reads the page files of the pages folder and writes their routes, unless the file already says the same. */
async function writeRouteTypes(root: string, settings: RouteTypesSettings): Promise<void> {
  let found: string[];
  try {
    found = await readdir(resolve(root, settings.pages), { recursive: true });
  } catch {
    throw new Error(`tupik-pages: \`routeTypes\` found no pages folder at ${settings.pages}; set \`routeTypes.pages\``);
  }
  const files = found
    .filter((file) => settings.extensions.some((extension) => file.endsWith(extension)))
    .map((file) => '/pages/' + file.split(sep).join('/'))
    // The order of a folder listing depends on the file system; a sorted list names the same two files in an error.
    .sort();
  const source = routeTypes(files, '/pages/');
  const target = resolve(root, settings.file);
  const current = await readFile(target, 'utf8').catch(() => undefined);
  if (current === source) return;
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, source);
}

/** Import counter: a new query makes Node load a rebuilt server entry instead of its cached copy. */
let imports = 0;

interface PrerenderSettings {
  readonly concurrency: number;
  readonly log: (message: string) => void;
  readonly failOnClassifiedIslandProps: boolean;
  readonly budgets: PageBudgets;
  /** Keep every file in memory, check the internal links, and only then write. */
  readonly checkLinks: boolean;
  /** Keep every file in memory, audit the pages, and only then write. */
  readonly seo?: SeoBuildOptions;
  /** Write the llms files of the collections that recorded entries. */
  readonly llms: boolean;
  /** Write the modulepreload links of the island chunks into each page. */
  readonly preloadIslands: boolean;
  /** The public base path of the site, which the URLs in the HTML start with. */
  readonly base: string;
  /** `target: 'static'`: refuse a page that needs a server, and remove the server bundle at the end. */
  readonly staticSite: boolean;
  /** The Vite root. */
  readonly root: string;
  /** `incremental`: the folder that keeps the pages of the last build. */
  readonly cacheDir?: string;
  /** `timings`: the stages of the prerender are marked on it. */
  readonly timer?: PhaseTimer;
}

/** Thrown by an incremental build that cannot vouch for what it reused: the build runs again and renders every page. */
class CacheNotTrusted extends Error {}

/** The audit manifest, next to the client and server folders: it describes the site and is not part of it. */
export const AUDIT_FILE = 'tupik-pages.json';

/**
 * Imports the built server entry, renders the pages it registered for prerender and writes each one to the client
 * folder as soon as it is rendered: only the path, the file name and the links of a written page are kept. Then
 * writes the audit manifest of what was built, prints the bytes of every route and checks the budgets.
 */
async function writePrerendered(out: string, settings: PrerenderSettings): Promise<void> {
  const { concurrency, log } = settings;
  const { cacheDir } = settings;
  if (cacheDir !== undefined && (isInside(cacheDir, resolve(out, 'client')) || isInside(cacheDir, resolve(out, 'server')))) {
    throw new Error('tupik-pages: the `incremental` cache folder must be outside the client and server folders of the build, which are emptied and published');
  }
  const { cacheDir: _cacheDir, ...withoutCache } = settings;
  const run = async (incremental: boolean): Promise<void> => {
    clearPrerender();
    clearLlms();
    // Before the import: `createPages` only keeps its routes for the audit while a build records.
    setAuditMode('record');
    try {
      await prerenderAndAudit(out, incremental ? settings : withoutCache, concurrency, log);
    } finally {
      setAuditMode('off');
    }
  };
  try {
    await run(true);
  } catch (error) {
    if (!(error instanceof CacheNotTrusted)) throw error;
    log(`tupik-pages: incremental: ${error.message}; rendering every page`);
    // The cache folder is left as it was: the next incremental build reads it again and decides again.
    await run(false);
  }
}

/** The pages of the last build an incremental build may reuse, and the fetch that answers with them. */
interface Incremental {
  readonly cache: PrerenderCache;
  readonly fetch: (request: Request) => Promise<Response>;
  /** How many pages were answered from the cache. */
  reused: number;
}

/**
 * Wraps the app for an incremental build: a path whose page declares a key is answered with the stored response of
 * the last build when the key is the same, and its audit renders are recorded again, so every later step sees what
 * a render would have given it. Any other path goes to the app; a keyed page that answers 200 HTML is stored.
 */
async function incrementalFetch(
  entries: Awaited<ReturnType<typeof collectPrerenderEntries>>,
  fetch: (request: Request) => Response | Promise<Response>,
  cache: PrerenderCache,
  origin: string,
): Promise<Incremental> {
  // By the URL the build requests: two paths with one URL are told apart by neither, so neither has a key.
  const keyed = new Map<string, { readonly path: string; readonly key: string } | undefined>();
  for (const entry of entries) {
    const url = new URL(entry.path, origin).href;
    const key = keyed.has(url) ? undefined : await entry.key?.();
    keyed.set(url, key === undefined ? undefined : { path: entry.path, key });
  }
  const state: Incremental = {
    cache,
    reused: 0,
    fetch: async (request) => {
      const page = keyed.get(request.url);
      if (page === undefined) return fetch(request);
      const stored = await cache.reuse(page.path, page.key);
      if (stored !== undefined) {
        for (const render of stored.renders) recordAuditRender(render);
        state.reused += 1;
        // A copy over its own buffer: the type of a body does not take a view of a buffer that may be shared.
        const body = new Uint8Array(stored.body.byteLength);
        body.set(stored.body);
        return new Response(body, { headers: { 'content-type': stored.contentType } });
      }
      const response = await fetch(request);
      const contentType = response.headers.get('content-type') ?? '';
      if (response.status !== 200 || !contentType.includes('text/html')) return response;
      const body = new Uint8Array(await response.arrayBuffer());
      // What the render of this page recorded for the audit: found by the path it rendered, as other pages render meanwhile.
      const pathname = new URL(request.url).pathname;
      const renders = auditRenders().filter((render) => render.path === pathname);
      // A page that recorded no render is not one this build can replay: it is rendered every time.
      if (renders.length > 0) await cache.store(page.path, page.key, { body, contentType, renders });
      return new Response(body, { status: 200, headers: response.headers });
    },
  };
  return state;
}

/**
 * Refuses a target whose path, from `root` down, goes through a symbolic link: a link left in the output would send the
 * write to another folder. The root itself is the user's choice and is not checked.
 */
async function assertNoLink(root: string, target: string): Promise<void> {
  let current = root;
  for (const part of relative(root, target).split(sep)) {
    current = resolve(current, part);
    if ((await lstat(current).catch(() => undefined))?.isSymbolicLink() === true) {
      throw new Error(`tupik-pages: ${relative(root, current)} is a symbolic link; the build does not write through it`);
    }
  }
}

async function prerenderAndAudit(out: string, settings: PrerenderSettings, concurrency: number, log: (message: string) => void): Promise<void> {
  settings.timer?.stage('prerender.import');
  const mod = (await import(pathToFileURL(resolve(out, 'server', 'server.mjs')).href + `?t=${Date.now()}-${++imports}`)) as ServerModule;
  const routes = collectAuditRoutes();
  // Before anything is rendered: a site that needs a server is not written as if it did not.
  if (settings.staticSite) assertStaticSite(routes);
  const entries = await collectPrerenderEntries();
  const paths = entries.map((entry) => entry.path);
  const notFound = hasNotFoundPage();
  const layout = htmlFilesLayout();
  const client = resolve(out, 'client');
  const documents: PageLinks[] = [];
  const store = async (file: StaticFile): Promise<void> => {
    const target = resolve(client, file.file);
    await assertNoLink(client, target);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.body);
    if (typeof file.body === 'string' && file.contentType.includes('text/html')) documents.push(pageLinks(file.path, file.body));
  };
  // With `checkLinks` or `seo` nothing is written until the pages were checked: the files wait here, in the order they arrived.
  const held: StaticFile[] = [];
  const hold = settings.checkLinks || settings.seo !== undefined;
  const keep = hold ? (file: StaticFile): void => void held.push(file) : store;
  let write = keep;
  if (settings.preloadIslands) {
    const manifest = await readClientManifest(client);
    write = (file) => {
      if (typeof file.body !== 'string' || !file.contentType.includes('text/html')) return keep(file);
      const hrefs = islandPreloads(manifest, islandsOf(file.body), settings.base);
      return keep({ ...file, body: withModulePreloads(file.body, hrefs, file.path) });
    };
  }
  const pages: BuildFilePage[] = [];
  const handler = mod.default;
  let incremental: Incremental | undefined;
  settings.timer?.stage('prerender.render');
  if (paths.length > 0 || notFound) {
    if (handler === undefined || typeof handler.fetch !== 'function') throw new Error('tupik-pages: the server entry must default-export { fetch }');
    // The output file of a path is known before it is rendered: a clash stops the build before anything is written.
    assertDistinctFiles(paths.map((path) => ({ path, file: outputFile(path, layout) })));
    const origin = 'http://localhost';
    if (settings.cacheDir !== undefined) {
      const fingerprint = await buildFingerprint({ root: settings.root, server: resolve(out, 'server'), client, base: settings.base });
      const cache = await openPrerenderCache(settings.cacheDir, fingerprint);
      if (cache.ignored !== undefined) log(`tupik-pages: incremental: the cache is not used (${cache.ignored}); rendering every page`);
      incremental = await incrementalFetch(entries, (request) => handler.fetch(request), cache, origin);
    }
    const fetch = incremental?.fetch ?? ((request: Request) => handler.fetch(request));
    pages.push(...(await renderStaticEach(fetch, paths, { origin, htmlFiles: layout, concurrency, write })));
    if (notFound) {
      const file = await renderNotFound((request) => handler.fetch(request));
      assertDistinctFiles([...pages, file]);
      await write(file);
      pages.push({ path: file.path, file: file.file });
    }
  }
  settings.timer?.stage('prerender.write');
  const extra = collectBuildFiles(pages);
  assertDistinctFiles([...pages, ...extra]);
  for (const file of extra) await write(file);
  let llmsCount = 0;
  let llmsHash: string | undefined;
  if (settings.llms) {
    const llms = llmsFiles(llmsEntries());
    llmsHash = filesHash(llms);
    // The llms files come from the collections this build created. A collection created only inside the loader of
    // a reused page was not, so with the same bundle the files must be the ones of the last build.
    if (incremental !== undefined && incremental.reused > 0 && incremental.cache.llms !== llmsHash) {
      throw new CacheNotTrusted('the llms files differ from the last build, so a reused page may have skipped the collection that feeds them');
    }
    assertDistinctFiles([...pages, ...extra, ...llms]);
    for (const file of llms) await write(file);
    llmsCount = llms.length;
  }
  if (hold) {
    const site = { base: settings.base, routes: routes.filter((route) => !route.prerender).map((route) => route.path) };
    if (settings.checkLinks) checkLinks(held, site);
    if (settings.seo !== undefined) reportSeo(held, site, settings.seo, log);
    for (const file of held) await store(file);
  }
  if (llmsCount > 0) log(`tupik-pages: wrote ${llmsCount} llms file${llmsCount === 1 ? '' : 's'}`);
  const count = pages.length + extra.length;
  if (count > 0) log(`tupik-pages: prerendered ${count} page${count === 1 ? '' : 's'}`);
  if (incremental !== undefined) log(`tupik-pages: incremental: reused ${incremental.reused} of ${paths.length} prerendered path${paths.length === 1 ? '' : 's'}`);

  settings.timer?.stage('prerender.audit');
  const renders = auditRenders();
  const patterns = new Map(renders.map((render) => [render.path, render.pattern]));
  const routeOf = (path: string): string | undefined => patterns.get(path);
  // Sorted by path: with a concurrency above 1 the pages are written in the order they finish.
  const measured = await measurePages(
    [...documents].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
    client,
    settings.base,
  );
  await mkdir(out, { recursive: true });
  await assertNoLink(out, resolve(out, AUDIT_FILE));
  await writeFile(resolve(out, AUDIT_FILE), JSON.stringify(auditManifest(routes, renders, measured), null, 2) + '\n');
  if (measured.length > 0) log(bytesTable(measured, routeOf));
  if (settings.failOnClassifiedIslandProps) {
    const found = [...new Set(renders.flatMap(describeClassified))];
    if (found.length > 0) {
      throw new Error(
        `tupik-pages: island props are public JSON in the HTML, and a classified field reaches one ` +
          `(see ${AUDIT_FILE}; pass only the fields the island needs):\n  ${found.join('\n  ')}`,
      );
    }
  }
  const over = overBudget(measured, settings.budgets, routeOf);
  if (over.length > 0) throw new Error(`tupik-pages: over the budget (\`budgets\`, bytes not compressed):\n  ${over.join('\n  ')}`);
  // Only a build that passed every check keeps its pages for the next one.
  if (incremental !== undefined) await incremental.cache.commit(llmsHash);
  settings.timer?.stage();
  // Last, so a build that failed above keeps the bundle that explains it. The folder holds only this build's output.
  if (settings.staticSite) {
    await rm(resolve(out, 'server'), { recursive: true, force: true });
    log(`tupik-pages: static site in ${client}; the server bundle was removed`);
  }
}

/** Prints the findings of the SEO audit; throws them instead when `failOn` covers one of them. */
function reportSeo(files: readonly StaticFile[], site: CheckLinksOptions, seo: SeoBuildOptions, log: (message: string) => void): void {
  const { failOn, ...options } = seo;
  const findings = auditSeo(files, { ...options, ...site });
  const report = `tupik-pages: ${formatSeoFindings(findings)}`;
  if (failOn !== undefined && findings.some((finding) => failOn === 'warning' || finding.severity === 'error')) throw new Error(report);
  log(report);
}

/** The client manifest of the build, for `preloadIslands`: without it no island chunk can be named. */
async function readClientManifest(client: string): Promise<ClientManifest> {
  try {
    return JSON.parse(await readFile(resolve(client, '.vite', 'manifest.json'), 'utf8')) as ClientManifest;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`tupik-pages: \`preloadIslands\` could not read the client manifest (${reason})`);
  }
}

/** Refuses a site that cannot be served as files: a page rendered per request, or one that takes a form post. */
function assertStaticSite(routes: readonly AuditRoute[]): void {
  const list = (found: readonly AuditRoute[]): string => found.map((route) => `\n  ${route.path} (${route.file})`).join('');
  const dynamic = routes.filter((route) => !route.prerender);
  const posting = routes.filter((route) => route.prerender && route.forms.length > 0);
  if (dynamic.length + posting.length === 0) return;
  throw new Error(
    'tupik-pages: `target: "static"` builds a site with no server' +
      (dynamic.length === 0 ? '' : `\nthese pages do not declare \`prerender\`, so they would be rendered per request:${list(dynamic)}`) +
      (posting.length === 0 ? '' : `\nthese pages take a form post (\`action\`), which needs a server:${list(posting)}`) +
      '\nprerender them (and move the forms to an API), or build with `target: "node"` or `"workers"`',
  );
}

/** A configured entry as a root-relative path, without a leading `./` or `/`. */
function entryPath(entry: string): string {
  return entry.replace(/^\.\//, '').replace(/^\//, '');
}

/** The manifest chunk of the client entry: by key, then by `src`, then the entry chunk. */
function entryChunk(manifest: Manifest, clientEntry: string) {
  const path = entryPath(clientEntry);
  const byKey = [path, clientEntry, './' + path].map((key) => manifest[key]).find((chunk) => chunk !== undefined);
  if (byKey !== undefined) return byKey;
  const chunks = Object.values(manifest);
  return chunks.find((chunk) => chunk.isEntry ?? false) ?? chunks.find((chunk) => chunk.src === path || chunk.src === './' + path);
}

/** The runner URL of the server entry: root-relative inside the project, the absolute path outside it. */
function entryUrl(root: string, entry: string): string {
  const absolute = isAbsolute(entry) ? entry : resolve(root, entry);
  const rel = relative(root, absolute).split(sep).join('/');
  return rel.startsWith('../') || rel === '..' ? absolute : '/' + rel;
}
