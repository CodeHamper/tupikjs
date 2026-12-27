/** A piece of an HTML document, in order. `raw` is an element whose content is text and not markup. */
export type HtmlToken =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'close'; readonly name: string }
  | { readonly kind: 'open'; readonly name: string; readonly attributes: ReadonlyMap<string, string>; readonly selfClosing: boolean }
  | { readonly kind: 'raw'; readonly name: string; readonly attributes: ReadonlyMap<string, string>; readonly text: string };

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

/** The text of an attribute value: named entities an HTML serializer writes, and numeric ones. */
function decodeEntities(value: string): string {
  return value.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hex ?? '', 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const RAW: ReadonlySet<string> = new Set(['script', 'style', 'textarea', 'title']);

/** The index after the `>` that ends the tag opened before `from`; a `>` inside a quoted value does not end it. */
function tagEnd(html: string, from: number): number {
  let quote = '';
  for (let at = from; at < html.length; at += 1) {
    const char = html.charAt(at);
    if (quote !== '') {
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '>') return at + 1;
  }
  return html.length;
}

/** The attributes of a tag, lowercase and decoded; the first of a repeated name wins, as in a browser. */
function attributesOf(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const [, name, double, single, bare] of source.matchAll(ATTRIBUTE)) {
    const key = (name ?? '').toLowerCase();
    if (!attributes.has(key)) attributes.set(key, decodeEntities(double ?? single ?? bare ?? ''));
  }
  return attributes;
}

/** Reads a document in one pass, without building a tree. Comments and the doctype are left out. */
export function* htmlTokens(html: string): Generator<HtmlToken> {
  // ASCII only: `toLowerCase` makes some characters longer, and the two strings must share their indexes.
  const lower = html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    const stop = open === -1 ? html.length : open;
    if (stop > at) yield { kind: 'text', text: decodeEntities(html.slice(at, stop)) };
    if (open === -1) return;
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      at = end === -1 ? html.length : end + 3;
      continue;
    }
    const next = html.charAt(open + 1);
    if (next === '!' || next === '?') {
      at = tagEnd(html, open + 1);
      continue;
    }
    const closing = next === '/';
    const start = open + (closing ? 2 : 1);
    const name = /^[a-z][^\s/>]*/.exec(lower.slice(start, start + 64))?.[0];
    if (name === undefined) {
      yield { kind: 'text', text: '<' };
      at = open + 1;
      continue;
    }
    at = tagEnd(html, start + name.length);
    if (closing) {
      yield { kind: 'close', name };
      continue;
    }
    const source = html.slice(start + name.length, at - 1);
    const attributes = attributesOf(source);
    if (!RAW.has(name)) {
      yield { kind: 'open', name, attributes, selfClosing: source.endsWith('/') };
      continue;
    }
    const end = lower.indexOf(`</${name}`, at);
    const text = html.slice(at, end === -1 ? html.length : end);
    // The content of `title` and `textarea` has entities; the one of `script` and `style` is taken as written.
    yield { kind: 'raw', name, attributes, text: name === 'title' || name === 'textarea' ? decodeEntities(text) : text };
    at = end === -1 ? html.length : tagEnd(html, end);
  }
}
