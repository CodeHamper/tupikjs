import { htmlTokens } from './html-scan.js';
import { repeatedIds } from './json-ld.js';
import { brokenLinks } from './prerender.js';
import type { CheckLinksOptions, StaticFile } from './prerender.js';

/** `error` is a page that is wrong; `warning` is one that is worse than it could be, or that only looks wrong. */
export type SeoSeverity = 'error' | 'warning';

/** Every rule and its default severity, in the order a page reports them. */
const SEVERITY = {
  /** One `<title>` that is not empty. */
  title: 'error',
  /** One `<meta name="description">` that is not empty. */
  description: 'error',
  /** `<html lang>` with a language tag. */
  lang: 'error',
  /** Exactly one `<h1>`. */
  h1: 'error',
  /** A heading is at most one level below the one before it. */
  'heading-order': 'warning',
  /** Every `<img>` has an `alt`, which may be empty for a decorative image. */
  'img-alt': 'error',
  /** At most one canonical link, a valid address and the same as `og:url`. */
  canonical: 'error',
  /** A page with Open Graph tags has a title, a description and an image, the image as an absolute URL. */
  'open-graph': 'warning',
  /** Each JSON-LD block parses, has a `@context`, and gives each `@id` of a `@graph` to one node. */
  'json-ld': 'error',
  /** Internal links have a target: the check of `checkLinks`. */
  links: 'error',
  /** No text left from a draft. */
  placeholder: 'warning',
} as const satisfies Readonly<Record<string, SeoSeverity>>;

export type SeoRule = keyof typeof SEVERITY;

const RULES = Object.keys(SEVERITY) as readonly SeoRule[];

export interface SeoFinding {
  /** Path of the page, such as `/blog/hello`. */
  readonly path: string;
  readonly rule: SeoRule;
  readonly severity: SeoSeverity;
  readonly message: string;
}

export interface SeoAuditOptions extends CheckLinksOptions {
  /** Change the severity of a rule, or turn it `off`. A rule left out keeps its default. */
  readonly rules?: Readonly<Partial<Record<SeoRule, SeoSeverity | 'off'>>>;
  /** Return true to leave a page out of the audit. Links to it still find it. */
  readonly exclude?: (path: string) => boolean;
}

/** Checks `rules` and `exclude`; `label` starts the errors. */
export function validateSeoOptions(options: SeoAuditOptions, label: string): void {
  for (const [rule, severity] of Object.entries(options.rules ?? {})) {
    if (!Object.hasOwn(SEVERITY, rule)) throw new Error(`${label}: there is no rule "${rule}"; the rules are ${RULES.join(', ')}`);
    if (!['error', 'warning', 'off', undefined].includes(severity)) throw new Error(`${label}: rule "${rule}" must be "error", "warning" or "off"`);
  }
  if (options.exclude !== undefined && typeof options.exclude !== 'function') throw new Error(`${label}: \`exclude\` must be a function`);
}

/** What the rules read from one document. */
interface PageFacts {
  lang: string | undefined;
  readonly titles: string[];
  /** Contents of the `<meta>` tags by lowercase `name` or `property`, in document order. */
  readonly meta: Map<string, string[]>;
  readonly canonicals: string[];
  readonly headings: { readonly level: number; text: string }[];
  /** The `src` of every image without `alt`. */
  readonly imagesWithoutAlt: string[];
  readonly jsonLd: string[];
  /** Visible text, without the one of code samples. */
  text: string;
}

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** Elements whose text is a sample or is not shown, so a placeholder in it is not a mistake. */
const QUOTED: ReadonlySet<string> = new Set(['code', 'pre', 'kbd', 'samp']);

/** A block starts and ends a line of the text; an inline tag does not split a sentence. */
const BLOCK = /^(?:p|div|li|h[1-6]|br|td|th|section|article)$/;

/** Adds to the list of `key` in place: a copy per item is quadratic. */
function append(lists: Map<string, string[]>, key: string, value: string): void {
  const list = lists.get(key);
  if (list === undefined) lists.set(key, [value]);
  else list.push(value);
}

function readPage(html: string): PageFacts {
  const facts: PageFacts = { lang: undefined, titles: [], meta: new Map(), canonicals: [], headings: [], imagesWithoutAlt: [], jsonLd: [], text: '' };
  let quoted = 0;
  let svg = 0;
  let template = 0;
  let heading: PageFacts['headings'][number] | undefined;
  for (const token of htmlTokens(html)) {
    if (token.kind === 'close') {
      if (token.name === 'template') template = Math.max(0, template - 1);
      else if (token.name === 'svg') svg = Math.max(0, svg - 1);
      else if (QUOTED.has(token.name)) quoted = Math.max(0, quoted - 1);
      else if (/^h[1-6]$/.test(token.name)) heading = undefined;
      if (BLOCK.test(token.name)) facts.text += '\n';
      continue;
    }
    if (token.kind === 'open' && token.name === 'template') template += 1;
    // The content of a template is not part of the page.
    if (template > 0) continue;
    if (token.kind === 'text') {
      if (heading !== undefined) heading.text += token.text;
      if (quoted === 0) facts.text += token.text.replace(/\s+/g, ' ');
      continue;
    }
    const { name, attributes } = token;
    if (token.kind === 'raw') {
      // The `<title>` of an SVG names the drawing, not the page.
      if (name === 'title' && svg === 0) facts.titles.push(clean(token.text));
      else if (name === 'script' && /^\s*application\/ld\+json\s*(?:;|$)/i.test(attributes.get('type') ?? '')) facts.jsonLd.push(token.text);
      continue;
    }
    if (name === 'html') facts.lang ??= attributes.get('lang');
    else if (name === 'svg') svg += token.selfClosing ? 0 : 1;
    else if (QUOTED.has(name)) quoted += 1;
    else if (name === 'meta') {
      // One tag may serve two readers: `name="twitter:title" property="og:title"`.
      const keys = [attributes.get('name'), attributes.get('property')].filter((key) => key !== undefined);
      for (const key of new Set(keys.map((key) => key.toLowerCase()))) append(facts.meta, key, clean(attributes.get('content') ?? ''));
    } else if (name === 'link') {
      if ((attributes.get('rel') ?? '').toLowerCase().split(/\s+/).includes('canonical')) facts.canonicals.push((attributes.get('href') ?? '').trim());
    } else if (name === 'img') {
      if (!attributes.has('alt')) facts.imagesWithoutAlt.push(attributes.get('src') ?? '');
    } else if (/^h[1-6]$/.test(name)) {
      heading = { level: Number(name.charAt(1)), text: '' };
      facts.headings.push(heading);
    }
    if (BLOCK.test(name)) facts.text += '\n';
  }
  return facts;
}

/** An absolute http(s) URL, or undefined. */
function absoluteUrl(value: string): URL | undefined {
  if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return undefined;
  return new URL(value);
}

/** Stands for the origin of the site, which the audit does not know. */
const SITE = 'https://site.invalid';

/** A path that stays on the site: `//host` does not, nor does `/<tab>/host`, which a URL parser reads as the same. */
function isSitePath(value: string): boolean {
  return value.startsWith('/') && URL.canParse(value, SITE) && new URL(value, SITE).origin === SITE;
}

const quote = (text: string): string => JSON.stringify(text.length > 60 ? text.slice(0, 59) + '…' : text);

/** Why a value that must appear once and not be empty does not. */
function onceProblem(values: readonly string[], tag: string): string[] {
  if (values.length === 0) return [`the page has no ${tag}`];
  if (values.length > 1) return [`the page has ${values.length} ${tag} tags; keep one`];
  return values[0] === '' ? [`${tag} is empty`] : [];
}

function canonicalProblems({ canonicals, meta }: PageFacts): string[] {
  if (canonicals.length === 0) return [];
  if (canonicals.length > 1) return [`the page has ${canonicals.length} canonical links; keep one`];
  const [canonical = ''] = canonicals;
  if (!isSitePath(canonical) && absoluteUrl(canonical) === undefined) return [`canonical ${quote(canonical)} is not an http(s) URL or a path on the site`];
  const ogUrl = meta.get('og:url')?.[0];
  const og = ogUrl === undefined ? undefined : absoluteUrl(ogUrl);
  // A canonical written as a path has no origin of its own to compare.
  if (og === undefined || new URL(canonical, og).href === og.href) return [];
  return [`canonical ${quote(canonical)} and og:url ${quote(ogUrl ?? '')} are different addresses`];
}

function openGraphProblems({ meta }: PageFacts): string[] {
  if (![...meta.keys()].some((key) => key.startsWith('og:'))) return [];
  const problems = ['og:title', 'og:description', 'og:image']
    .filter((key) => (meta.get(key) ?? []).every((value) => value === ''))
    .map((key) => `the page has Open Graph tags but no ${key}`);
  for (const image of meta.get('og:image') ?? []) {
    if (image !== '' && absoluteUrl(image) === undefined) problems.push(`og:image ${quote(image)} is not an absolute http(s) URL`);
  }
  return problems;
}

function jsonLdProblems(blocks: readonly string[]): string[] {
  return blocks.flatMap((text, index) => {
    const block = blocks.length === 1 ? 'the JSON-LD block' : `JSON-LD block ${index + 1}`;
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      // Without the message of the engine, which changes between versions of Node.js.
      return [`${block} is not valid JSON`];
    }
    return (Array.isArray(value) ? (value as readonly unknown[]) : [value]).flatMap((item) => {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) return [`${block} is not an object`];
      const problems = '@context' in item ? [] : [`${block} has no @context`];
      const graph = (item as { readonly '@graph'?: unknown })['@graph'];
      if (!Array.isArray(graph)) return problems;
      return [...problems, ...repeatedIds(graph).map((id) => `${block} has more than one node with the @id ${quote(id)}`)];
    });
  });
}

/** A whole title or description that is a note or a value that was not there. */
const NOTE = /^(?:todo|tbd|fixme|untitled|undefined|null|nan)$/i;
/** Dummy text: "lorem ipsum" as a whole line or with the words that follow it in the filler, so a text about it passes. */
const DUMMY = /lorem ipsum(?=,? dolor)|(?<=^ ?)lorem ipsum(?=[ .…]*$)|\[object Object\]/im;

function placeholderProblems({ titles, meta, text }: PageFacts): string[] {
  const fields: readonly (readonly [string, string | undefined])[] = [
    ['<title>', titles[0]],
    ...['description', 'og:title', 'og:description'].map((key) => [key, meta.get(key)?.[0]] as const),
  ];
  const problems = fields
    .filter(([, value]) => value !== undefined && (NOTE.test(value) || DUMMY.test(value)))
    .map(([field, value]) => `${field} is placeholder text: ${quote(value ?? '')}`);
  const found = DUMMY.exec(text.replace(/ +/g, ' '))?.[0];
  if (found !== undefined) problems.push(`the text of the page has a placeholder: ${quote(found)}`);
  return problems;
}

function headingOrderProblems(headings: PageFacts['headings']): string[] {
  return headings.flatMap(({ level, text }, index) => {
    const before = headings[index - 1]?.level;
    return before === undefined || level <= before + 1 ? [] : [`<h${level}> ${quote(clean(text))} comes after <h${before}>; a level is skipped`];
  });
}

/** A language tag such as `en` or `pt-BR`. */
const LANGUAGE = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i;

/** The problems of one page by rule; `links` is found over the whole site. */
function pageProblems(path: string, facts: PageFacts): Readonly<Record<Exclude<SeoRule, 'links'>, readonly string[]>> {
  const { lang, titles, meta, headings, imagesWithoutAlt } = facts;
  const h1 = headings.filter((heading) => heading.level === 1).length;
  // The `none` of `max-image-preview: none` is a value, so it is joined to its name.
  const robots = [...(meta.get('robots') ?? []), ...(meta.get('googlebot') ?? [])].join(',').replace(/ ?: ?/g, ':');
  // A page out of the index needs none of what a search result or a shared link shows.
  const indexed = path !== '/404.html' && !/(?:^|[\s,])(?:noindex|none)(?=[\s,]|$)/i.test(robots);
  return {
    title: onceProblem(titles, '<title>'),
    description: indexed ? onceProblem(meta.get('description') ?? [], 'meta description') : [],
    lang: lang === undefined ? ['<html> has no lang'] : LANGUAGE.test(lang) ? [] : [`<html lang> ${quote(lang)} is not a language tag such as "en" or "pt-BR"`],
    h1: h1 === 1 ? [] : [h1 === 0 ? 'the page has no <h1>' : `the page has ${h1} <h1> headings; keep one`],
    'heading-order': headingOrderProblems(headings),
    'img-alt': imagesWithoutAlt.map((src) => `<img src=${quote(src)}> has no alt; use alt="" for a decorative image`),
    canonical: indexed ? canonicalProblems(facts) : [],
    'open-graph': indexed ? openGraphProblems(facts) : [],
    'json-ld': jsonLdProblems(facts.jsonLd),
    placeholder: placeholderProblems(facts),
  };
}

/**
 * Audits the rendered HTML files and returns what it finds, sorted by page and then by rule; it never throws for a
 * finding. The rules read the markup only: no network, no clock, no score, so the same files give the same list. A
 * page with `noindex`, and `404.html`, skip `description`, `canonical` and `open-graph`. `tupikPages({ seo })` runs it
 * in the build.
 */
export function auditSeo(files: readonly StaticFile[], options: SeoAuditOptions = {}): SeoFinding[] {
  validateSeoOptions(options, 'pages: auditSeo');
  const severityOf = (rule: SeoRule): SeoSeverity | 'off' => options.rules?.[rule] ?? SEVERITY[rule];
  const links = new Map<string, string[]>();
  if (severityOf('links') !== 'off') {
    for (const { from, href, reason } of brokenLinks(files, options)) append(links, from, `${href} has no target (${reason})`);
  }
  const findings: SeoFinding[] = [];
  const documents = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const { path, body, contentType } of documents) {
    if (typeof body !== 'string' || !contentType.includes('text/html') || options.exclude?.(path) === true) continue;
    const problems = { ...pageProblems(path, readPage(body)), links: links.get(path) ?? [] };
    for (const rule of RULES) {
      const severity = severityOf(rule);
      if (severity === 'off') continue;
      for (const message of new Set(problems[rule])) findings.push({ path, rule, severity, message });
    }
  }
  return findings;
}

/** The findings as the build prints them: a count, then one line each. */
export function formatSeoFindings(findings: readonly SeoFinding[]): string {
  if (findings.length === 0) return 'seo: no findings';
  const errors = findings.filter((finding) => finding.severity === 'error').length;
  const count = (value: number, word: string): string => `${value} ${word}${value === 1 ? '' : 's'}`;
  const lines = findings.map(({ path, rule, severity, message }) => `${path} ${severity} ${rule}: ${message}`);
  return `seo: ${count(errors, 'error')}, ${count(findings.length - errors, 'warning')}\n  ${lines.join('\n  ')}`;
}
