/** One page file mapped to its route. */
export interface PageRoute {
  /** Source key, as `import.meta.glob` gave it. */
  readonly file: string;
  /** Tupik route pattern (`/users/:id`, `/docs/*path`). */
  readonly pattern: string;
}

const SEGMENT = /^[A-Za-z_$][\w$]*$/;

/**
 * Route pattern of a page file, relative to the pages directory: `index` is the folder root, `[id]` a parameter and
 * `[...path]` a wildcard (last segment only). Returns undefined for files that are not routes: names starting with
 * `_` (shared components next to the pages) and segments in parentheses are skipped as route groups.
 */
export function fileToPattern(relative: string): string | undefined {
  const withoutExt = relative.replace(/\.(tsx|jsx|ts|js|mts|mjs)$/, '');
  if (withoutExt === relative) return undefined;
  const parts = withoutExt.split('/').filter((part) => part !== '' && part !== '.');
  if (parts.some((part) => part.startsWith('_'))) return undefined;
  const segments: string[] = [];
  parts.forEach((part, index) => {
    const last = index === parts.length - 1;
    if (/^\(.+\)$/.test(part)) return;
    if (last && part === 'index') return;
    const wildcard = /^\[\.\.\.(.+)\]$/.exec(part);
    if (wildcard) {
      if (!last) throw new Error(`pages: "${relative}" has a wildcard [...${wildcard[1]}] before the last segment`);
      segments.push('*' + name(wildcard[1] ?? '', relative));
      return;
    }
    const param = /^\[(.+)\]$/.exec(part);
    if (param) {
      segments.push(':' + name(param[1] ?? '', relative));
      return;
    }
    if (/[[\]]/.test(part)) throw new Error(`pages: "${relative}" mixes text and a [param] in one segment`);
    segments.push(part);
  });
  return '/' + segments.join('/');
}

function name(raw: string, file: string): string {
  if (!SEGMENT.test(raw)) throw new Error(`pages: "${file}" uses "${raw}" as a parameter name; use letters, digits and _`);
  return raw;
}

/** Path of a glob key relative to the pages root: an exact prefix wins, otherwise the first `root` in the key. */
export function relativeTo(file: string, root: string): string | undefined {
  const base = root.endsWith('/') ? root : root + '/';
  const at = file.startsWith(base) ? 0 : file.indexOf(base);
  return at === -1 ? undefined : file.slice(at + base.length);
}

/** Glob keys under `root` turned into routes, static before dynamic, duplicates refused. */
export function pageRoutes(files: readonly string[], root: string): PageRoute[] {
  const seen = new Map<string, string>();
  const routes: PageRoute[] = [];
  for (const file of files) {
    const relative = relativeTo(file, root);
    if (relative === undefined) throw new Error(`pages: "${file}" is outside the pages root "${root}"`);
    const pattern = fileToPattern(relative);
    if (pattern === undefined) continue;
    const key = pattern.replace(/:[^/]+/g, ':').replace(/\*[^/]*$/, '*');
    const other = seen.get(key);
    if (other !== undefined) throw new Error(`pages: "${file}" and "${other}" both serve ${pattern}`);
    seen.set(key, file);
    routes.push({ file, pattern });
  }
  return routes.sort((a, b) => rank(a.pattern) - rank(b.pattern) || a.pattern.localeCompare(b.pattern));
}

function rank(pattern: string): number {
  if (pattern.includes('*')) return 2;
  return pattern.includes(':') ? 1 : 0;
}
