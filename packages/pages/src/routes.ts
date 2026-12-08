/** One parameter embedded in a segment, with optional literal prefix and suffix. */
export interface RouteAffix {
  readonly name: string;
  readonly prefix: string;
  readonly suffix: string;
}

/** One page file mapped to its route. */
export interface PageRoute {
  readonly file: string;
  /** Pattern used by the core router, with any literal affix removed from the parameter. */
  readonly pattern: string;
  /** URL shape, with the literal affix kept around the parameter. */
  readonly urlPattern: string;
  /** Parameters whose segment carries a literal prefix or suffix. */
  readonly affixes: readonly RouteAffix[];
}

interface RouteShape {
  readonly pattern: string;
  readonly urlPattern: string;
  readonly affixes: readonly RouteAffix[];
}

const SEGMENT = /^[A-Za-z_$][\w$]*$/;
const PARAM = /\[([^[\]]*)\]/g;

export function fileToPattern(relative: string): string | undefined {
  return fileToRoute(relative)?.pattern;
}

/** Map a page file to its router pattern, its URL shape and the affixes of its parameters. */
export function fileToRoute(relative: string): RouteShape | undefined {
  const withoutExt = relative.replace(/\.(tsx|jsx|ts|js|mts|mjs)$/, '');
  if (withoutExt === relative) return undefined;
  const parts = withoutExt.split('/').filter((part) => part !== '' && part !== '.');
  if (parts.some((part) => part.startsWith('_'))) return undefined;
  const pattern: string[] = [];
  const url: string[] = [];
  const affixes: RouteAffix[] = [];
  parts.forEach((part, index) => {
    const last = index === parts.length - 1;
    if (/^\(.+\)$/.test(part)) return;
    if (last && part === 'index') return;
    const wildcard = /^\[\.\.\.(.+)\]$/.exec(part);
    if (wildcard) {
      if (!last) throw new Error(`pages: "${relative}" has a wildcard [...${wildcard[1]}] before the last segment`);
      const wildcardName = name(wildcard[1] ?? '', relative);
      pattern.push('*' + wildcardName);
      url.push('*' + wildcardName);
      return;
    }
    if (/[[\]]/.test(part)) {
      const parsed = parseSegment(part, relative);
      pattern.push(':' + parsed.affix.name);
      url.push(parsed.url);
      affixes.push(parsed.affix);
      return;
    }
    pattern.push(part);
    url.push(part);
  });
  return { pattern: '/' + pattern.join('/'), urlPattern: '/' + url.join('/'), affixes };
}

function parseSegment(part: string, file: string): { readonly url: string; readonly affix: RouteAffix } {
  const matches = [...part.matchAll(PARAM)];
  if (matches.length === 0) throw new Error(`pages: "${file}" has an unmatched "[" or "]" in one segment`);
  if (matches.length > 1) throw new Error(`pages: "${file}" has two parameters in one segment; use only one [param]`);
  const match = matches[0];
  if (match === undefined) throw new Error(`pages: "${file}" has an unmatched "[" or "]" in one segment`);
  const literal = part.slice(0, match.index) + part.slice(match.index + match[0].length);
  if (/[[\]]/.test(literal)) throw new Error(`pages: "${file}" has an unmatched "[" or "]" in one segment`);
  const raw = match[1] ?? '';
  if (raw.startsWith('...')) throw new Error(`pages: "${file}" mixes text and a wildcard [...${raw.slice(3)}] in one segment`);
  const affix = { name: name(raw, file), prefix: part.slice(0, match.index), suffix: part.slice(match.index + match[0].length) };
  return { url: affix.prefix + ':' + affix.name + affix.suffix, affix };
}

function name(raw: string, file: string): string {
  if (!SEGMENT.test(raw)) throw new Error(`pages: "${file}" uses "${raw}" as a parameter name; use letters, digits and _`);
  return raw;
}

export function relativeTo(file: string, root: string): string | undefined {
  const base = root.endsWith('/') ? root : root + '/';
  const at = file.startsWith(base) ? 0 : file.indexOf(base);
  return at === -1 ? undefined : file.slice(at + base.length);
}

export function pageRoutes(files: readonly string[], root: string): PageRoute[] {
  const seen = new Map<string, string>();
  const routes: PageRoute[] = [];
  for (const file of files) {
    const relative = relativeTo(file, root);
    if (relative === undefined) throw new Error(`pages: "${file}" is outside the pages root "${root}"`);
    const shape = fileToRoute(relative);
    if (shape === undefined) continue;
    const key = routeKey(shape.urlPattern);
    const other = seen.get(key);
    if (other !== undefined) throw new Error(`pages: "${file}" and "${other}" both serve ${shape.pattern}`);
    seen.set(key, file);
    routes.push({ file, ...shape });
  }
  return routes.sort(
    (a, b) => rank(a.pattern) - rank(b.pattern) || a.pattern.localeCompare(b.pattern) || compareRoutes(a, b),
  );
}

/** Two files collide when their URL shapes differ only by parameter names. */
function routeKey(urlPattern: string): string {
  return urlPattern.replace(/:[A-Za-z_$][\w$]*/g, ':');
}

/** True when every parameter is a plain `[param]`, with no literal text around it. */
export function isPureRoute(route: PageRoute): boolean {
  return route.affixes.every((affix) => affix.prefix === '' && affix.suffix === '');
}

/**
 * Sort routes that share a router pattern: the longest suffix wins, then the longest prefix, and a bare `[param]` comes
 * last. A candidate with no literal affix only matches the URLs no more specific route claims.
 */
export function compareRoutes(a: PageRoute, b: PageRoute): number {
  const pure = Number(isPureRoute(a)) - Number(isPureRoute(b));
  if (pure !== 0) return pure;
  const suffix = suffixLength(b) - suffixLength(a);
  if (suffix !== 0) return suffix;
  const prefix = prefixLength(b) - prefixLength(a);
  if (prefix !== 0) return prefix;
  return a.urlPattern.localeCompare(b.urlPattern);
}

/**
 * Match the raw parameter values against one route, removing the literal prefix and suffix of each parameter.
 * Returns undefined when a value does not have the expected shape or the parameter would be empty.
 */
export function matchRoute(route: PageRoute, params: Readonly<Record<string, string>>): Record<string, string> | undefined {
  if (isPureRoute(route)) return { ...params };
  let matched: Record<string, string> | undefined;
  for (const affix of route.affixes) {
    const raw = params[affix.name];
    if (raw === undefined) return undefined;
    if (!raw.startsWith(affix.prefix) || !raw.endsWith(affix.suffix)) return undefined;
    if (raw.length <= affix.prefix.length + affix.suffix.length) return undefined;
    if (affix.prefix === '' && affix.suffix === '') continue;
    const value = raw.slice(affix.prefix.length, raw.length - affix.suffix.length);
    // A slash or backslash, decoded or still percent-encoded, is not part of one URL segment: refuse rather than serve a split path.
    if (/[\\/]|%2f|%5c/i.test(value)) return undefined;
    matched ??= { ...params };
    matched[affix.name] = value;
  }
  return matched ?? { ...params };
}

function suffixLength(route: PageRoute): number {
  return route.affixes.reduce((total, affix) => total + affix.suffix.length, 0);
}

function prefixLength(route: PageRoute): number {
  return route.affixes.reduce((total, affix) => total + affix.prefix.length, 0);
}

function rank(pattern: string): number {
  if (pattern.includes('*')) return 2;
  return pattern.includes(':') ? 1 : 0;
}
