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

/** Elements whose content is text up to their own closing tag. */
const RAW: ReadonlySet<string> = new Set(['script', 'style', 'textarea', 'title']);

/** Sticky patterns for the parts of a tag; the spaces are the ones of HTML, not all of `\s`. */
const TAG_NAME = /[a-z][^\t\n\f\r />]*/iy;
const BEFORE_ATTRIBUTE = /[\t\n\f\r /]*/y;
/** An `=` where a name should start is part of the name. */
const ATTRIBUTE_NAME = /=?[^\t\n\f\r />=]*/y;
const EQUALS = /[\t\n\f\r ]*=[\t\n\f\r ]*/y;
const BARE_VALUE = /[^\t\n\f\r >]*/y;

/** The index after what a sticky or global `pattern` matches from `at` on, or undefined. */
function endOf(pattern: RegExp, html: string, at: number): number | undefined {
  pattern.lastIndex = at;
  return pattern.test(html) ? pattern.lastIndex : undefined;
}

interface Tag {
  readonly attributes: ReadonlyMap<string, string>;
  readonly selfClosing: boolean;
  /** The index after the `>`. */
  readonly end: number;
}

/**
 * Reads the attributes from the end of a tag name to the `>` as a browser does: a quote opens a value only right after
 * the `=`, and the first of a repeated name wins. Undefined when the document ends inside the tag.
 */
function readTag(html: string, from: number): Tag | undefined {
  const attributes = new Map<string, string>();
  let at = from;
  for (;;) {
    const start = at;
    at = endOf(BEFORE_ATTRIBUTE, html, start) ?? start;
    if (at >= html.length) return undefined;
    // The `/` of `<a href=/docs/>` is part of the value, which is then where `start` is.
    if (html.charAt(at) === '>') return { attributes, selfClosing: at > start && html.charAt(at - 1) === '/', end: at + 1 };
    const nameEnd = endOf(ATTRIBUTE_NAME, html, at) ?? at;
    const name = html.slice(at, nameEnd).toLowerCase();
    at = nameEnd;
    let value = '';
    const valueAt = endOf(EQUALS, html, nameEnd);
    if (valueAt !== undefined) {
      const quote = html.charAt(valueAt);
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, valueAt + 1);
        if (close === -1) return undefined;
        value = html.slice(valueAt + 1, close);
        at = close + 1;
      } else {
        at = endOf(BARE_VALUE, html, valueAt) ?? valueAt;
        value = html.slice(valueAt, at);
      }
    }
    if (!attributes.has(name)) attributes.set(name, decodeEntities(value));
  }
}

/** The index after the next `text`, or the end of the document. */
function after(html: string, text: string, from: number): number {
  const at = html.indexOf(text, from);
  return at === -1 ? html.length : at + text.length;
}

/** The index after the comment that opens at `open`; `<!-->` and `<!--->` are whole comments. */
function commentEnd(html: string, open: number): number {
  return endOf(/<!---?>/y, html, open) ?? endOf(/--!?>/g, html, open + 4) ?? html.length;
}

const isForeignRoot = (name: string | undefined): boolean => name === 'svg' || name === 'math';

/**
 * Reads a document in one pass, without building a tree. Comments and the doctype are left out. Inside `<svg>` and
 * `<math>` a `/>` closes any element and CDATA is text; the content of `foreignObject` and `desc` is HTML again.
 */
export function* htmlTokens(html: string): Generator<HtmlToken> {
  /** The open elements that change how the content is read, the innermost last. */
  const scopes: string[] = [];
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    const stop = open === -1 ? html.length : open;
    if (stop > at) yield { kind: 'text', text: decodeEntities(html.slice(at, stop)) };
    if (open === -1) return;
    const foreign = isForeignRoot(scopes.at(-1));
    if (html.startsWith('<!--', open)) {
      at = commentEnd(html, open);
      continue;
    }
    if (foreign && html.startsWith('<![CDATA[', open)) {
      const end = html.indexOf(']]>', open + 9);
      yield { kind: 'text', text: html.slice(open + 9, end === -1 ? html.length : end) };
      at = end === -1 ? html.length : end + 3;
      continue;
    }
    const next = html.charAt(open + 1);
    const closing = next === '/';
    const start = open + (closing ? 2 : 1);
    const nameEnd = endOf(TAG_NAME, html, start);
    if (nameEnd === undefined) {
      // A doctype, `<?` and `</` without a name end at the first `>`, whatever is quoted in them.
      if (closing || next === '!' || next === '?') at = after(html, '>', start);
      else {
        yield { kind: 'text', text: '<' };
        at = open + 1;
      }
      continue;
    }
    const name = html.slice(start, nameEnd).toLowerCase();
    const tag = readTag(html, nameEnd);
    if (tag === undefined) return;
    at = tag.end;
    if (closing) {
      if (scopes.at(-1) === name) scopes.pop();
      yield { kind: 'close', name };
      continue;
    }
    const { attributes, selfClosing } = tag;
    if (!RAW.has(name) || (foreign && selfClosing)) {
      const scope = isForeignRoot(name) || (foreign && (name === 'foreignobject' || name === 'desc'));
      if (scope && !selfClosing) scopes.push(name);
      yield { kind: 'open', name, attributes, selfClosing };
      continue;
    }
    // The name must be whole: `</scripts>` does not close a `<script>`. In a drawing, the end of the drawing also ends it.
    const close = new RegExp(`</(${name}${foreign ? '|svg|math' : ''})(?=[\\t\\n\\f\\r />])`, 'gi');
    close.lastIndex = at;
    const found = close.exec(html);
    const text = html.slice(at, found?.index ?? html.length);
    // The content of `title` and `textarea` has entities; the one of `script` and `style` is taken as written.
    yield { kind: 'raw', name, attributes, text: name === 'title' || name === 'textarea' ? decodeEntities(text) : text };
    if (found === null) return;
    at = found[1]?.toLowerCase() === name ? (readTag(html, close.lastIndex)?.end ?? html.length) : found.index;
  }
}
