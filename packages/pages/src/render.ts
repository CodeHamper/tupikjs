import { h } from 'preact';
import type { ComponentType } from 'preact';
import { renderToString } from 'preact-render-to-string';
import type { IslandUse } from './audit.js';
import { collectIslands } from './island.js';
import { INLINE_STYLE_CSS } from './inline-styles.js';
import { speculationRules } from './prefetch.js';
import type { Prefetch, PrefetchRules } from './prefetch.js';
import { isSafeUrl, isSitePath } from './url.js';

/** Files the HTML links: the client entry (only on pages with islands), always-on scripts and stylesheets. */
export interface PageAssets {
  /** Module scripts that hydrate islands; left out of pages that render none. */
  readonly scripts?: readonly string[];
  /** Module scripts every page loads (the Vite client in dev). */
  readonly always?: readonly string[];
  readonly styles?: readonly string[];
}

/** A script file a head links: a path on the site in a page or layout head, an http(s) URL or path in the global head. */
export interface ScriptFile {
  readonly src: string;
  readonly type?: 'module';
  /** Loads the script without blocking the parser (`async`), as an ad or analytics tag does. */
  readonly async?: boolean;
  /** CORS mode of the request (`crossorigin`), such as `anonymous` for a script the page reads errors from. */
  readonly crossorigin?: 'anonymous' | 'use-credentials';
}

/** Inline script code: only the global head of `createPages` takes it (checked at startup). */
export interface InlineScript {
  readonly inline: string;
}

/** One `<meta>` tag, by `name` or by `property`; `media` limits it to a media query, as two `theme-color` tags need. */
export type MetaTag = ({ readonly name: string; readonly content: string } | { readonly property: string; readonly content: string }) & {
  readonly media?: string;
};

/** `<head>` tags and `<html>` and `<body>` attributes of one page. */
export interface PageHead {
  readonly description?: string;
  readonly canonical?: string;
  readonly alternates?: readonly { readonly hreflang: string; readonly href: string }[];
  /** A later head replaces a tag with the same `name` (or `property`) and the same `media`. */
  readonly meta?: readonly MetaTag[];
  readonly styles?: readonly string[];
  readonly htmlAttrs?: Readonly<Record<string, string>>;
  /**
   * Attributes of `<body>`, such as `{ class: 'dark' }`, under the same rules as `htmlAttrs`: lowercase names, string
   * values, no event handler. A custom `document` writes them from `DocumentParts.bodyAttrs`.
   */
  readonly bodyAttrs?: Readonly<Record<string, string>>;
  /**
   * Structured data (schema.org), written as one `<script type="application/ld+json">` per object, in any head. It
   * is a data block, not code: the browser never runs it, and every `<` is escaped so a value cannot close the tag.
   * Heads accumulate their objects, outermost first.
   */
  readonly jsonLd?: object | readonly object[];
  readonly links?: readonly {
    readonly rel: string;
    readonly href: string;
    readonly type?: string;
    readonly as?: string;
    readonly crossorigin?: '' | 'anonymous' | 'use-credentials';
    readonly sizes?: string;
    readonly media?: string;
  }[];
  /**
   * Script files and inline code. A page or layout head takes only files at a path on the site; inline code is for the
   * global head of `createPages`. Both rules are checked at startup.
   */
  readonly scripts?: readonly (ScriptFile | InlineScript)[];
}

/** The global head of `createPages`: the same shape as `PageHead`, named for where inline scripts are allowed. */
export type GlobalHead = PageHead;

/** Where a head comes from: the global head may carry inline scripts, a page or layout head only script files on the site. */
export type HeadScope = 'global' | 'page';

/** Pieces of one page, for a custom `document`. */
export interface DocumentParts {
  /** Raw text, not escaped: write it with `escapeHtml(parts.lang)`. */
  readonly lang: string;
  /** Raw text, not escaped (it can come from loader props): write it with `escapeHtml(parts.title)`. */
  readonly title: string;
  /** `<link>` and `<script>` tags, already escaped. */
  readonly head: string;
  /** The rendered page. */
  readonly body: string;
  /** `<html>` attributes, already escaped, including `lang`. */
  readonly htmlAttrs: string;
  /** `<body>` attributes, already escaped, each with its leading space; empty when no head sets `bodyAttrs`. */
  readonly bodyAttrs: string;
}

/** Escapes text for HTML content and attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

const HTML_ATTR_NAME = /^[a-z][a-z0-9-]*$/;

/** Checks `htmlAttrs` or `bodyAttrs` (`option`) of the `<html>` or `<body>` element. */
function assertAttrs(value: unknown, label: string, option: 'htmlAttrs' | 'bodyAttrs'): asserts value is Readonly<Record<string, string>> | undefined {
  if (value === undefined) return;
  const element = option === 'htmlAttrs' ? '<html>' : '<body>';
  if (typeof value !== 'object' || value === null) throw new TypeError(`${label}: \`${option}\` must be an object`);
  for (const [name, attr] of Object.entries(value)) {
    if (/^on/i.test(name)) {
      throw new TypeError(`${label}: ${element} attribute "${name}" is an event handler, which would run as inline script`);
    }
    if (!HTML_ATTR_NAME.test(name)) {
      throw new TypeError(`${label}: invalid ${element} attribute name "${name}"; use lowercase letters, digits and dashes`);
    }
    if (typeof attr !== 'string') throw new TypeError(`${label}: ${element} attribute "${name}" must be a string`);
  }
}

export function assertHtmlAttrs(value: unknown, label: string): asserts value is Readonly<Record<string, string>> | undefined {
  assertAttrs(value, label, 'htmlAttrs');
}

/** The objects of a `jsonLd` value, in order. */
function jsonLdItems(value: object | readonly object[] | undefined): readonly object[] {
  return value === undefined ? [] : Array.isArray(value) ? (value as readonly object[]) : [value];
}

/** One JSON-LD object as the text of its data block: `<` escaped, so it cannot close the script or open a comment. */
function jsonLdText(item: object): string | undefined {
  const json: string | undefined = JSON.stringify(item);
  return json === undefined ? undefined : json.replace(/</g, '\\u003c');
}

function assertJsonLd(value: unknown, label: string): void {
  if (value === undefined) return;
  const plainObject = (item: unknown): boolean => typeof item === 'object' && item !== null && !Array.isArray(item);
  if (!(Array.isArray(value) ? value.every(plainObject) : plainObject(value))) {
    throw new TypeError(`${label}: \`jsonLd\` must be an object or an array of objects`);
  }
  for (const item of jsonLdItems(value as object | readonly object[])) {
    let text: string | undefined;
    try {
      text = jsonLdText(item);
    } catch {
      text = undefined;
    }
    if (text === undefined) throw new TypeError(`${label}: \`jsonLd\` could not be serialized as JSON`);
  }
}

/** One `scripts` entry: a file for any head; inline code only in the global head. */
function validateScript(script: unknown, label: string, scope: HeadScope): void {
  if (typeof script !== 'object' || script === null) throw new TypeError(`${label}: every script must be an object`);
  if ('inline' in script) {
    if (scope !== 'global') {
      throw new TypeError(`${label}: inline \`scripts\` are only allowed in the global head of createPages; a page or layout head takes { src } scripts`);
    }
    if (typeof script.inline !== 'string') throw new TypeError(`${label}: script \`inline\` must be a string`);
    if ('async' in script || 'crossorigin' in script) {
      throw new TypeError(`${label}: \`async\` and \`crossorigin\` apply to script files (\`src\`), not to inline code`);
    }
    return;
  }
  if (!('src' in script)) throw new TypeError(`${label}: every script needs \`src\` or \`inline\``);
  const { src, type, async, crossorigin } = script as { src: unknown; type?: unknown; async?: unknown; crossorigin?: unknown };
  if (typeof src !== 'string') throw new TypeError(`${label}: script \`src\` must be a string`);
  if (scope === 'page' && !isSitePath(src)) {
    throw new TypeError(`${label}: a page or layout script \`src\` must be a path on the site that starts with "/" (not "//")`);
  }
  if (scope === 'global' && !isSafeUrl(src)) throw new TypeError(`${label}: script \`src\` must be an http(s) URL or a path on the site`);
  if (type !== undefined && type !== 'module') throw new TypeError(`${label}: script \`type\` must be "module"`);
  if (async !== undefined && typeof async !== 'boolean') throw new TypeError(`${label}: script \`async\` must be a boolean`);
  if (crossorigin !== undefined && crossorigin !== 'anonymous' && crossorigin !== 'use-credentials') {
    throw new TypeError(`${label}: script \`crossorigin\` must be "anonymous" or "use-credentials"`);
  }
}

/** Validates a `head` value where it is declared or resolved; `scope` says whether inline scripts may appear. */
export function validatePageHead(value: unknown, label: string, scope: HeadScope): void {
  if (typeof value !== 'object' || value === null) throw new TypeError(`${label}: \`head\` must be an object or a function that returns one`);
  const head = value as PageHead;
  if (head.description !== undefined && typeof head.description !== 'string') throw new TypeError(`${label}: \`description\` must be a string`);
  if (head.canonical !== undefined && (typeof head.canonical !== 'string' || !isSafeUrl(head.canonical))) {
    throw new TypeError(`${label}: \`canonical\` must be an http(s) URL or a path on the site`);
  }
  if (head.styles !== undefined && (!Array.isArray(head.styles) || head.styles.some((href) => typeof href !== 'string' || !isSafeUrl(href)))) {
    throw new TypeError(`${label}: \`styles\` must be an array, each an http(s) URL or a path on the site`);
  }
  if (head.alternates !== undefined) {
    if (!Array.isArray(head.alternates)) throw new TypeError(`${label}: \`alternates\` must be an array`);
    for (const alternate of head.alternates) {
      if (typeof alternate?.hreflang !== 'string' || typeof alternate.href !== 'string' || !isSafeUrl(alternate.href)) {
        throw new TypeError(`${label}: every alternate needs a string \`hreflang\` and an http(s) URL or a path on the site as \`href\``);
      }
    }
  }
  if (head.meta !== undefined) {
    if (!Array.isArray(head.meta)) throw new TypeError(`${label}: \`meta\` must be an array`);
    for (const meta of head.meta) {
      const key = meta !== null && typeof meta === 'object' ? ('name' in meta ? meta.name : 'property' in meta ? meta.property : undefined) : undefined;
      if (typeof key !== 'string' || typeof meta.content !== 'string') {
        throw new TypeError(`${label}: every meta tag needs a string \`name\` or \`property\`, and \`content\``);
      }
      if (meta.media !== undefined && typeof meta.media !== 'string') throw new TypeError(`${label}: meta \`media\` must be a string`);
    }
  }
  if (head.links !== undefined) {
    if (!Array.isArray(head.links)) throw new TypeError(`${label}: \`links\` must be an array`);
    for (const link of head.links) {
      if (typeof link?.rel !== 'string' || !/^[a-z][a-z0-9 -]*$/.test(link.rel)) {
        throw new TypeError(`${label}: invalid link \`rel\` "${String(link?.rel)}"; use lowercase letters, digits, spaces and dashes`);
      }
      if (typeof link?.href !== 'string') throw new TypeError(`${label}: every link needs a string \`href\``);
      if (!isSafeUrl(link.href)) throw new TypeError(`${label}: link \`href\` must be an http(s) URL or a path on the site`);
      if (link.type !== undefined && typeof link.type !== 'string') throw new TypeError(`${label}: link \`type\` must be a string`);
      if (link.as !== undefined && typeof link.as !== 'string') throw new TypeError(`${label}: link \`as\` must be a string`);
      if (link.crossorigin !== undefined && !['', 'anonymous', 'use-credentials'].includes(link.crossorigin)) {
        throw new TypeError(`${label}: link \`crossorigin\` must be "", "anonymous" or "use-credentials"`);
      }
      if (link.sizes !== undefined && typeof link.sizes !== 'string') throw new TypeError(`${label}: link \`sizes\` must be a string`);
      if (link.media !== undefined && typeof link.media !== 'string') throw new TypeError(`${label}: link \`media\` must be a string`);
    }
  }
  if (head.scripts !== undefined) {
    if (!Array.isArray(head.scripts)) throw new TypeError(`${label}: \`scripts\` must be an array`);
    for (const script of head.scripts) validateScript(script, label, scope);
  }
  assertHtmlAttrs(head.htmlAttrs, label);
  assertAttrs(head.bodyAttrs, label, 'bodyAttrs');
  assertJsonLd(head.jsonLd, label);
}

/** The escaped `<body>` attributes of one page, each with its leading space. */
export function bodyAttributes(attrs: Readonly<Record<string, string>> | undefined): string {
  assertAttrs(attrs, 'pages', 'bodyAttrs');
  return Object.entries(attrs ?? {})
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join('');
}

/** The escaped `<html>` attributes of one page; a page `lang` wins over the site language. */
export function htmlAttributes(lang: string, attrs: Readonly<Record<string, string>> | undefined): { readonly lang: string; readonly htmlAttrs: string } {
  assertHtmlAttrs(attrs, 'pages');
  const effective = attrs?.['lang'] ?? lang;
  const entries: [string, string][] = [['lang', effective]];
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (name !== 'lang') entries.push([name, value]);
  }
  return { lang: effective, htmlAttrs: entries.map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('') };
}

/** Tags from a page `head`, already escaped. */
function pageHeadTags(head: GlobalHead | undefined): string {
  if (head === undefined) return '';
  let tags = '';
  if (head.description !== undefined) tags += `<meta name="description" content="${escapeHtml(head.description)}">`;
  if (head.canonical !== undefined) tags += `<link rel="canonical" href="${escapeHtml(head.canonical)}">`;
  for (const alternate of head.alternates ?? []) {
    tags += `<link rel="alternate" hreflang="${escapeHtml(alternate.hreflang)}" href="${escapeHtml(alternate.href)}">`;
  }
  for (const meta of head.meta ?? []) {
    const key = 'name' in meta ? `name="${escapeHtml(meta.name)}"` : `property="${escapeHtml(meta.property)}"`;
    tags += `<meta ${key} content="${escapeHtml(meta.content)}"${meta.media === undefined ? '' : ` media="${escapeHtml(meta.media)}"`}>`;
  }
  for (const link of head.links ?? []) {
    let tag = `<link rel="${escapeHtml(link.rel)}" href="${escapeHtml(link.href)}"`;
    if (link.type !== undefined) tag += ` type="${escapeHtml(link.type)}"`;
    if (link.as !== undefined) tag += ` as="${escapeHtml(link.as)}"`;
    if (link.crossorigin !== undefined) tag += ` crossorigin="${escapeHtml(link.crossorigin)}"`;
    if (link.sizes !== undefined) tag += ` sizes="${escapeHtml(link.sizes)}"`;
    if (link.media !== undefined) tag += ` media="${escapeHtml(link.media)}"`;
    tags += tag + '>';
  }
  for (const href of head.styles ?? []) tags += `<link rel="stylesheet" href="${escapeHtml(href)}">`;
  for (const script of head.scripts ?? []) {
    if ('inline' in script) {
      // `</` would close the tag and `<!--` could start the double-escaped state that swallows the rest of the page.
      tags += `<script>${script.inline.replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--')}</script>`;
    } else {
      let tag = `<script src="${escapeHtml(script.src)}"`;
      if (script.type === 'module') tag += ' type="module"';
      if (script.async === true) tag += ' async';
      if (script.crossorigin !== undefined) tag += ` crossorigin="${escapeHtml(script.crossorigin)}"`;
      tags += tag + '></script>';
    }
  }
  for (const item of jsonLdItems(head.jsonLd)) tags += `<script type="application/ld+json">${jsonLdText(item) ?? 'null'}</script>`;
  return tags;
}

/** Merges heads from the outermost source in: later scalars win, arrays accumulate in order, a later link replaces one with the same `rel` and `href` in place. */
export function mergePageHeads(...heads: readonly (GlobalHead | undefined)[]): GlobalHead | undefined {
  const present = heads.filter((head): head is GlobalHead => head !== undefined);
  if (present.length === 0) return undefined;
  const merged: {
    description?: string;
    canonical?: string;
    alternates?: Array<NonNullable<PageHead['alternates']>[number]>;
    meta?: Array<NonNullable<PageHead['meta']>[number]>;
    styles?: string[];
    htmlAttrs?: Record<string, string>;
    bodyAttrs?: Record<string, string>;
    jsonLd?: object[];
    links?: Array<NonNullable<PageHead['links']>[number]>;
    scripts?: NonNullable<GlobalHead['scripts']>;
  } = {};
  const htmlAttrs: Record<string, string> = {};
  const bodyAttrs: Record<string, string> = {};
  const jsonLd: object[] = [];
  const alternates: Array<NonNullable<PageHead['alternates']>[number]> = [];
  const meta: Array<NonNullable<PageHead['meta']>[number]> = [];
  const metaAt = new Map<string, number>();
  const styles: string[] = [];
  const seenStyles = new Set<string>();
  const links: Array<NonNullable<PageHead['links']>[number]> = [];
  const linkAt = new Map<string, number>();
  const scripts: NonNullable<GlobalHead['scripts']>[number][] = [];
  for (const head of present) {
    if (head.description !== undefined) merged.description = head.description;
    if (head.canonical !== undefined) merged.canonical = head.canonical;
    if (head.htmlAttrs !== undefined) Object.assign(htmlAttrs, head.htmlAttrs);
    if (head.bodyAttrs !== undefined) Object.assign(bodyAttrs, head.bodyAttrs);
    jsonLd.push(...jsonLdItems(head.jsonLd));
    alternates.push(...(head.alternates ?? []));
    for (const item of head.meta ?? []) {
      const key = `${'name' in item ? `name:${item.name}` : `property:${item.property}`}\u0000${item.media ?? ''}`;
      const at = metaAt.get(key);
      if (at === undefined) {
        metaAt.set(key, meta.length);
        meta.push(item);
      } else {
        meta[at] = item;
      }
    }
    for (const style of head.styles ?? []) {
      if (seenStyles.has(style)) continue;
      seenStyles.add(style);
      styles.push(style);
    }
    scripts.push(...(head.scripts ?? []));
    for (const link of head.links ?? []) {
      const key = `${link.rel}\u0000${link.href}`;
      const at = linkAt.get(key);
      if (at === undefined) {
        linkAt.set(key, links.length);
        links.push(link);
      } else {
        links[at] = link;
      }
    }
  }
  if (Object.keys(htmlAttrs).length > 0) merged.htmlAttrs = htmlAttrs;
  if (Object.keys(bodyAttrs).length > 0) merged.bodyAttrs = bodyAttrs;
  if (jsonLd.length > 0) merged.jsonLd = jsonLd;
  if (alternates.length > 0) merged.alternates = alternates;
  if (meta.length > 0) merged.meta = meta;
  if (styles.length > 0) merged.styles = styles;
  if (links.length > 0) merged.links = links;
  if (scripts.length > 0) merged.scripts = scripts;
  return merged;
}

/** The HTML shell around every page. */
export function defaultDocument(parts: DocumentParts): string {
  return (
    `<!doctype html><html${parts.htmlAttrs}><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(parts.title)}</title>` +
    `<style>${INLINE_STYLE_CSS.island}</style>${parts.head}</head><body${parts.bodyAttrs}>${parts.body}</body></html>`
  );
}

export interface RenderOptions {
  readonly title: string;
  readonly lang: string;
  readonly assets: PageAssets;
  readonly document: (parts: DocumentParts) => string;
  /** Page-specific tags and `<html>` and `<body>` attributes. */
  readonly pageHead?: GlobalHead;
  /** Extra tags for the head, already escaped (view transitions, speculation rules). */
  readonly head?: string;
  /** HTML added at the end of the body (the dev overlay). */
  readonly after?: string;
  /** Receives the islands the render produced, with the props each one serialized. */
  readonly onIslands?: (uses: readonly IslandUse[]) => void;
}

/**
 * Head tags for page navigation with no JavaScript: a cross-document view transition between pages of the same
 * origin, and speculation rules that prefetch same-origin links (skipped for links marked `data-no-prefetch`).
 * With `prefetchRules: 'inline'` (default) the rules are an inline script, which a CSP needs
 * `script-src 'inline-speculation-rules'` for. With `'header'` the head has no script: the rules are announced by the
 * `Speculation-Rules` response header (see `prefetch.ts`).
 */
export function navigationHead(options: {
  readonly viewTransitions?: boolean;
  readonly prefetch?: Prefetch;
  readonly prefetchRules?: PrefetchRules;
}): string {
  let head = options.viewTransitions === true ? `<style>${INLINE_STYLE_CSS.viewTransition}</style>` : '';
  if (options.prefetch !== undefined && options.prefetch !== false && options.prefetchRules !== 'header') {
    head += `<script type="speculationrules">${speculationRules(options.prefetch)}</script>`;
  }
  return head;
}

/** Full HTML of one page; scripts that hydrate islands only when the page rendered one. */
export function renderPage(component: ComponentType<never>, props: unknown, options: RenderOptions): string {
  const { result: body, islands, uses } = collectIslands(() => renderToString(h(component, props as never)));
  options.onIslands?.(uses);
  const { assets } = options;
  const scripts = [...(assets.always ?? []), ...(islands.size > 0 ? (assets.scripts ?? []) : [])];
  const { lang, htmlAttrs } = htmlAttributes(options.lang, options.pageHead?.htmlAttrs);
  const head =
    (assets.styles ?? []).map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`).join('') +
    pageHeadTags(options.pageHead) +
    scripts.map((src) => `<script type="module" src="${escapeHtml(src)}"></script>`).join('') +
    (options.head ?? '');
  const bodyAttrs = bodyAttributes(options.pageHead?.bodyAttrs);
  return options.document({ lang, title: options.title, head, body: body + (options.after ?? ''), htmlAttrs, bodyAttrs });
}
