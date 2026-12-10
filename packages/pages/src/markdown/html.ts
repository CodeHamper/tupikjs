import { escapeHtml } from '../render.js';

/** Elements `html` may allow, each with its own attributes; `class`, `title`, `lang` and `dir` are allowed on all. */
const SAFE_ELEMENTS: Readonly<Record<string, readonly string[]>> = {
  abbr: [],
  aside: [],
  br: [],
  dd: [],
  del: [],
  details: ['open'],
  div: [],
  dl: [],
  dt: [],
  figcaption: [],
  figure: [],
  ins: [],
  kbd: [],
  mark: [],
  s: [],
  section: [],
  small: [],
  span: [],
  sub: [],
  summary: [],
  sup: [],
  u: [],
};
const GLOBAL_ATTRIBUTES = ['class', 'title', 'lang', 'dir'];
const VOID = new Set(['br']);
/** Elements that start an HTML block when a line begins with them (the rest are inline). */
export const BLOCK_ELEMENTS: ReadonlySet<string> = new Set(['aside', 'dd', 'details', 'div', 'dl', 'dt', 'figcaption', 'figure', 'section', 'summary']);
/** Every scan stops at the next `<`, so a `<` without `>` costs the distance to the next one: linear on hostile text. */
export const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^<>]*)>/g;
const ATTRIBUTE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** The allowed elements, lowercased; an element outside the safe list (script, iframe, style, a form...) throws. */
export function allowedElements(names: readonly string[] | undefined): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const raw of names ?? []) {
    const name = raw.toLowerCase();
    if (!Object.hasOwn(SAFE_ELEMENTS, name)) {
      throw new TypeError(`markdown html: <${raw}> cannot be allowed; safe elements: ${Object.keys(SAFE_ELEMENTS).join(', ')}`);
    }
    allowed.add(name);
  }
  return allowed;
}

/** Open allowed elements, so every one the text opens is closed and a stray closing tag is dropped. */
export interface HtmlState {
  readonly allowed: ReadonlySet<string>;
  readonly open: string[];
}

function attributes(name: string, raw: string): string {
  const kept = [...GLOBAL_ATTRIBUTES, ...(SAFE_ELEMENTS[name] ?? [])];
  let out = '';
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const attribute = (match[1] as string).toLowerCase();
    if (!kept.includes(attribute) || out.includes(` ${attribute}`)) continue;
    const value = match[2] ?? match[3] ?? match[4];
    if (attribute === 'dir' && value !== 'ltr' && value !== 'rtl' && value !== 'auto') continue;
    out += value === undefined ? ` ${attribute}` : ` ${attribute}="${escapeHtml(value)}"`;
  }
  return out;
}

/** The tag rebuilt from its allowed parts, or `undefined` when the element is not allowed (the caller escapes it). */
export function safeTag(state: HtmlState, closing: boolean, rawName: string, rawAttributes: string): string | undefined {
  const name = rawName.toLowerCase();
  if (!state.allowed.has(name)) return undefined;
  if (VOID.has(name)) return closing ? '' : `<${name}>`;
  if (!closing) {
    state.open.push(name);
    return `<${name}${attributes(name, rawAttributes)}>`;
  }
  const at = state.open.lastIndexOf(name);
  if (at === -1) return '';
  return state.open.splice(at).reverse().map((open) => `</${open}>`).join('');
}

/** Closes what the text left open, innermost first. */
export function closeAll(state: HtmlState): string {
  return state.open.splice(0).reverse().map((open) => `</${open}>`).join('');
}

/** A line of an HTML block: allowed tags rebuilt, everything else escaped as text. */
export function htmlLine(state: HtmlState, line: string): string {
  let out = '';
  let last = 0;
  for (const match of line.matchAll(TAG)) {
    const tag = safeTag(state, match[1] === '/', match[2] as string, match[3] as string);
    out += escapeHtml(line.slice(last, match.index)) + (tag ?? escapeHtml(match[0]));
    last = match.index + match[0].length;
  }
  return out + escapeHtml(line.slice(last));
}

/** HTML comments are dropped; an unclosed one stays as text. Linear: each search starts where the last ended. */
export function withoutComments(value: string): string {
  let out = '';
  let position = 0;
  for (let start = value.indexOf('<!--'); start !== -1; start = value.indexOf('<!--', position)) {
    const end = value.indexOf('-->', start + 4);
    if (end === -1) break;
    out += value.slice(position, start);
    position = end + 3;
  }
  return out + value.slice(position);
}
