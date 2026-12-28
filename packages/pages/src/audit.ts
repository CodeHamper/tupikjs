import type { ClassPaths, DataClass } from '@tupik/core';

/** One form a page takes: the single `action` (`action: null`) or a named one, always a POST to the page URL. */
export interface AuditForm {
  readonly action: string | null;
  readonly method: 'POST';
  /** Who may post, in the words of the dev panel (`public`, `authenticated`, `auth: required · owner check`). */
  readonly access: string;
  /** Data classes of the input schema. */
  readonly classes: ClassPaths;
}

/** What `createPages` knows about one page route before any request. */
export interface AuditRoute {
  /** The URL pattern, such as `/blog/:slug`. */
  readonly path: string;
  readonly file: string;
  readonly access: string;
  readonly methods: readonly string[];
  /** Whether the page declares `prerender`. */
  readonly prerender: boolean;
  /** Data classes of the props schema. A `secret` field is listed, and never rendered. */
  readonly classes: ClassPaths;
  readonly forms: readonly AuditForm[];
  readonly locale?: string;
  /** The `cache` of the page, when the page sends it: only a page with `access: 'public'` does. */
  readonly cache?: RouteCache;
}

/** The `Cache-Control` a page declares with `cache`, in seconds. */
export interface RouteCache {
  readonly maxAge: number;
  readonly staleWhileRevalidate?: number;
}

/** Bytes on disk (not compressed) of the pages of one route: for each kind, the largest page the build rendered. */
export interface RouteBytes {
  readonly html: number;
  readonly css: number;
  readonly js: number;
  /**
   * Scripts the islands of the page load later with `import()`, such as the lazy routes of a client-side router. They
   * are not in `js`, and `budgets` does not count them. Absent when there are none.
   */
  readonly jsOnDemand?: number;
}

/** The bytes of one rendered page, by its path, as the build measured them. */
export interface PathBytes extends RouteBytes {
  readonly path: string;
}

/** A classified props field whose value was passed to an island: island props are public JSON in the HTML. */
export interface ClassifiedProp {
  /** Path of the value inside the island props, such as `user.email`. */
  readonly prop: string;
  /** Path of the field in the props schema of the page. */
  readonly field: string;
  readonly class: DataClass;
}

export interface AuditIsland {
  readonly name: string;
  readonly classified: readonly ClassifiedProp[];
}

/** One island a render produced, with the props it serialized. */
export interface IslandUse {
  readonly name: string;
  readonly props: object;
}

/** What one render of a page showed. */
export interface AuditRender {
  readonly file: string;
  /** The URL pattern of the route, when the page is a route (an error page has none). */
  readonly pattern: string | undefined;
  /** The path that was rendered. */
  readonly path: string;
  readonly islands: readonly AuditIsland[];
}

/** One route of `tupik-pages.json`. */
export interface ManifestRoute extends Omit<AuditRoute, 'prerender'> {
  /** `static` for a page that declares `prerender`, which the build writes as HTML; `dynamic` for one rendered per request. */
  readonly mode: 'static' | 'dynamic';
  /** How many pages of this route the build rendered. */
  readonly prerendered: number;
  /** Islands of the rendered pages; absent for a route the build did not render, whose islands are not known. */
  readonly islands?: readonly AuditIsland[];
  /** Bytes of the rendered pages; absent for a route the build did not render, whose output was not measured. */
  readonly bytes?: RouteBytes;
}

/**
 * The audit manifest a build writes as `<outDir>/tupik-pages.json`. Fields are only ever added to version 1, each
 * optional or with a value for every route, so a reader of an older manifest keeps working.
 */
export interface AuditManifest {
  readonly version: 1;
  readonly routes: readonly ManifestRoute[];
}

/** Classes whose values must not reach the browser unnoticed. `secret` is not here: it is cut before any render. */
const WATCHED: readonly DataClass[] = ['pii', 'health'];

/** Nesting followed inside props: deeper values are not JSON a page would render. */
const MAX_DEPTH = 32;

interface Leaf {
  readonly field: string;
  readonly class: DataClass;
}

type Primitive = string | number | boolean;
const isPrimitive = (value: unknown): value is Primitive => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

/** Calls `visit` with every primitive under `value` and its dot path; arrays count as a path segment. */
function leaves(value: unknown, path: string, visit: (leaf: Primitive, path: string, key: string) => void, depth = 0, key = ''): void {
  if (isPrimitive(value)) return visit(value, path, key);
  if (typeof value !== 'object' || value === null || depth > MAX_DEPTH) return;
  for (const [name, child] of Object.entries(value)) {
    leaves(child, path === '' ? name : path + '.' + name, visit, depth + 1, Array.isArray(value) ? key : name);
  }
}

/** The values at a class path: arrays are transparent, `*` takes every value of a dictionary. */
function valuesAt(value: unknown, segments: readonly string[], at = 0): unknown[] {
  if (Array.isArray(value)) return value.flatMap((item) => valuesAt(item, segments, at));
  const segment = segments[at];
  if (segment === undefined) return [value];
  if (typeof value !== 'object' || value === null) return [];
  const record = value as Record<string, unknown>;
  if (segment === '*') return Object.values(record).flatMap((item) => valuesAt(item, segments, at + 1));
  return Object.hasOwn(record, segment) ? valuesAt(record[segment], segments, at + 1) : [];
}

/**
 * The classified values of `props` that the islands of one render received. Island props are plain JSON, so a value
 * is followed by what it is, not by where it came from: a string equal to a classified value counts anywhere in the
 * island props; a number or a boolean counts only under a prop with the name of the field (`age`), since `true` or
 * `42` are equal to too many things. An empty string never counts.
 */
export function classifiedIslandProps(props: unknown, classes: ClassPaths, uses: readonly IslandUse[]): AuditIsland[] {
  const known = new Map<Primitive, Leaf[]>();
  for (const dataClass of WATCHED) {
    for (const field of classes[dataClass] ?? []) {
      for (const value of valuesAt(props, field.split('.'))) {
        leaves(value, '', (leaf) => {
          // An empty string carries nothing to protect, and is equal to every other empty string.
          if (leaf === '') return;
          const found = known.get(leaf);
          if (found === undefined) known.set(leaf, [{ field, class: dataClass }]);
          else if (!found.some((other) => other.field === field)) found.push({ field, class: dataClass });
        });
      }
    }
  }
  return uses.map(({ name, props: islandProps }) => {
    const classified: ClassifiedProp[] = [];
    if (known.size > 0) {
      leaves(islandProps, '', (leaf, prop, key) => {
        for (const { field, class: dataClass } of known.get(leaf) ?? []) {
          const named = field.split('.').at(-1) === key;
          if (typeof leaf === 'string' || named) classified.push({ prop, field, class: dataClass });
        }
      });
    }
    return { name, classified };
  });
}

/** One line per classified value an island received, for an error. */
export function describeClassified(render: Pick<AuditRender, 'file' | 'path' | 'islands'>): string[] {
  return render.islands.flatMap((island) =>
    island.classified.map(
      ({ prop, field, class: dataClass }) => `${render.path} (${render.file}): island "${island.name}" receives the ${dataClass} field "${field}" as prop "${prop}"`,
    ),
  );
}

/** Islands of several renders as one list: one entry per name, each classified prop once, in a stable order. */
function mergeIslands(renders: readonly AuditRender[]): AuditIsland[] {
  const byName = new Map<string, Map<string, ClassifiedProp>>();
  for (const render of renders) {
    for (const island of render.islands) {
      let props = byName.get(island.name);
      if (props === undefined) byName.set(island.name, (props = new Map()));
      for (const item of island.classified) props.set(`${item.prop}\n${item.field}\n${item.class}`, item);
    }
  }
  return [...byName]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, props]) => ({ name, classified: [...props.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, item]) => item) }));
}

/** For each kind, the largest of the measured pages; undefined when none of the paths was measured. */
function largestBytes(paths: readonly string[], measured: ReadonlyMap<string, RouteBytes>): RouteBytes | undefined {
  let largest: RouteBytes | undefined;
  for (const path of paths) {
    const page = measured.get(path);
    if (page === undefined) continue;
    const jsOnDemand = Math.max(largest?.jsOnDemand ?? 0, page.jsOnDemand ?? 0);
    largest = {
      html: Math.max(largest?.html ?? 0, page.html),
      css: Math.max(largest?.css ?? 0, page.css),
      js: Math.max(largest?.js ?? 0, page.js),
      ...(jsOnDemand === 0 ? {} : { jsOnDemand }),
    };
  }
  return largest;
}

/**
 * The manifest of one build: every page route, with how it is served and what the renders of the build showed about
 * its islands. `bytes` holds the pages the build measured, by path; a route none of them belongs to has no `bytes`.
 */
export function auditManifest(routes: readonly AuditRoute[], renders: readonly AuditRender[], bytes: readonly PathBytes[] = []): AuditManifest {
  const measured = new Map<string, RouteBytes>(bytes.map((page) => [page.path, page]));
  const sorted = [...routes].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return {
    version: 1,
    routes: sorted.map(({ prerender: declared, ...route }) => {
      const own = renders.filter((render) => render.file === route.file && render.pattern === route.path);
      const largest = largestBytes(
        own.map((render) => render.path),
        measured,
      );
      return {
        ...route,
        mode: declared ? 'static' : 'dynamic',
        prerendered: own.length,
        ...(own.length === 0 ? {} : { islands: mergeIslands(own) }),
        ...(largest === undefined ? {} : { bytes: largest }),
      };
    }),
  };
}
