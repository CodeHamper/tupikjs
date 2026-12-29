import { escapeHtml } from '../render.js';
import { safeHref } from '../url.js';
import type { ImageAttributes, LinkAttributes, RenderContext } from './context.js';
import { decodeEntity, ENTITY, entities } from './entities.js';
import { nextTag, safeTag, tagAt, withoutComments } from './html.js';
import { referenceKey } from './references.js';

// Every scan stops at the next opening delimiter (`[` for a label, `](` for a URL, the next `*`, `**`, `~~` or
// opening `_`/`__` for emphasis): a failed match then costs the distance to that delimiter, so hostile text stays
// linear, not quadratic, even though emphasis may span the lines of one block.
/** A link or image; the URL may hold one level of balanced parentheses, as in `/wiki/Rust_(language)`. */
const INLINE = /(!?)\[([^[\]]*)\]\(((?:(?!\]\()(?:[^()\s]|\([^()\s]*\)))+)(?:\s+"([^"]*)")?\)/g;
const PLAIN_IMAGE = /!\[([^[\]]*)\]\((?:(?!\]\()(?:[^()]|\([^()]*\)))*\)/g;
const PLAIN_LINK = /\[([^[\]]*)\]\((?:(?!\]\()(?:[^()]|\([^()]*\)))*\)/g;
/** `[text][label]`, `[label][]` or `[label]`, resolved only when the label is defined. */
const REFERENCE = /(!?)\[([^[\]]*)\](?:\[([^[\]]*)\])?/g;
const PLAIN_REFERENCE = /\[([^[\]^][^[\]]*)\]\[[^[\]]*\]/g;
// Emphasis spans the whole inline source of one block, line breaks included (`[\s\S]`, never past the block: each
// block is rendered on its own). A delimiter next to whitespace on its inner side is text, as in CommonMark, so
// `2 * 3` on one line and `4 * 5` on the next never pair.
/** `***x***` and `___x___`: emphasis around strong, matched before either so the tags nest. */
const STRONG_EM = /\*\*\*(?![\s*])((?:(?!\*\*\*)[\s\S])+?)(?<!\s)\*\*\*|(?<!\w)___(?!\s)((?:(?!(?<!\w)___)[\s\S])+?)(?<!\s)___(?!\w)/g;
const STRONG = /\*\*(?!\s)((?:(?!\*\*)[\s\S])+?)(?<!\s)\*\*|(?<!\w)__(?!\s)((?:(?!(?<!\w)__)[\s\S])+?)(?<!\s)__(?!\w)/g;
const EM = /\*(?!\s)([^*]+?)(?<!\s)\*|(?<!\w)_(?!\s)((?:(?!(?<!\w)_)[\s\S])+?)(?<!\s)_(?!\w)/g;
const STRIKE = /~~(?![\s~])((?:(?!~~)[\s\S])+?)(?<!\s)~~/g;
const CODE = /``(?!`)(.+?)``|`([^`]+)`/g;
const AUTOLINK = /<((?:https?|mailto):[^\s<>]+)>/g;
const AUTOLINK_AT = new RegExp(AUTOLINK.source, 'y');
// A bare URL ends before trailing punctuation, as in GFM: `see https://a.dev.` links `https://a.dev`.
const BARE_URL = /\b(?:https?:\/\/|www\.)[^\s<\uE0F2]*[^\s<\uE0F2\uE0F3?!.,:;*_~'")\]]/g;
const FOOTNOTE_REF = /\[\^([^\]\s\uE0F0]{1,100})\]/g;
const ESCAPABLE = /\\([!-/:-@[-`{-~])/g;
/** Escaped punctuation rides as a private-use character, so emphasis and links never see it. */
const ESCAPED = /[-]/g;
/** Marker for an escaped backtick, held out of code-span extraction because the backtick itself would delimit. */
const ESCAPED_BACKTICK = '\uE0F5';

/** Protects `\`` after an odd-length backslash run, so code extraction cannot open a span on it. */
function protectEscapedBackticks(value: string): string {
  return value.replace(/\\`+/g, (match: string, offset: number, whole: string) => {
    let before = 0;
    for (let i = offset - 1; i >= 0 && whole.charAt(i) === '\\'; i -= 1) before += 1;
    return before % 2 === 0 ? ESCAPED_BACKTICK.repeat(match.length - 1) : match;
  });
}

/** A code span held out of the text: `\uE0F0` + its index + `\uE0F1`, so `**\`x\`**` is still bold. */
const CODE_MARK = /\uE0F0(\d+)\uE0F1/g;
/**
 * A finished link, image or bare-URL anchor held out of the text the same way: `\uE0F2` + its index + `\uE0F3`.
 * Emphasis then runs once over the whole source, so `**see [x](y) here**` pairs around the link.
 */
const HELD_MARK = /\uE0F2(\d+)\uE0F3/g;
/** A hard line break inside a paragraph (two trailing spaces or a backslash). */
export const HARD_BREAK = '';

/** The real characters behind escaped punctuation: a URL is checked as the browser will read it. */
function unescaped(value: string): string {
  return value
    .replace(ESCAPED, (char) => String.fromCharCode(char.charCodeAt(0) - 0xe000))
    .replaceAll(ESCAPED_BACKTICK, '`');
}

/** A value as plain text: code spans back to their text, escapes undone. For URLs and attributes, never markup. */
function plainValue(context: RenderContext, value: string): string {
  return unescaped(value.replace(HELD_MARK, '').replace(CODE_MARK, (_m, index: string) => context.codeTexts[Number(index)] ?? ''));
}

/** `safeHref` on the URL as the browser will read it. */
function safeUrl(context: RenderContext, value: string): string | undefined {
  return safeHref(plainValue(context, value));
}

/** Holds finished HTML out of the text; the mark that stands for it is restored at the end of `inline`. */
function hold(context: RenderContext, html: string): string {
  context.held.push(html);
  return `\uE0F2${context.held.length - 1}\uE0F3`;
}

/** Held HTML back in place; a held link may itself carry marks (its label), so each one is restored in turn. */
function restore(context: RenderContext, value: string): string {
  return value.replace(HELD_MARK, (_m, index: string) => restore(context, context.held[Number(index)] ?? ''));
}

function emphasis(escaped: string): string {
  return escaped
    .replace(STRONG_EM, (_m, a: string | undefined, b: string | undefined) => `<em><strong>${a ?? b ?? ''}</strong></em>`)
    .replace(STRONG, (_m, a: string | undefined, b: string | undefined) => `<strong>${a ?? b ?? ''}</strong>`)
    .replace(EM, (match: string, a: string | undefined, b: string | undefined) => wrap('em', match, a ?? b ?? ''))
    .replace(STRIKE, (match: string, a: string) => wrap('del', match, a));
}

/** Wraps `inner` in `tag` only when the tags already inside it are balanced, so the HTML never crosses. */
function wrap(tag: string, match: string, inner: string): string {
  for (const inside of ['strong', 'em']) {
    if (inner.split(`<${inside}>`).length !== inner.split(`</${inside}>`).length) return match;
  }
  return `<${tag}>${inner}</${tag}>`;
}

/**
 * Spans `educated` must leave byte-identical: footnote references, code span and held-link marks (each one whole, so
 * the text right after it is still educated) and an escaped-punctuation placeholder with the character after it.
 * The linear scanner returns the same parts `split` gave with the old capturing pattern.
 */
function markEnd(value: string, start: number, startCode: number, endCode: number): number {
  if (value.charCodeAt(start) !== startCode) return -1;
  let i = start + 1;
  const digitsStart = i;
  while (i < value.length) {
    const code = value.charCodeAt(i);
    if (code < 0x30 || code > 0x39) break;
    i += 1;
  }
  if (i === digitsStart || i >= value.length || value.charCodeAt(i) !== endCode) return -1;
  return i + 1;
}

function splitProtected(value: string): string[] {
  const parts: string[] = [];
  const length = value.length;
  let last = 0;
  let position = 0;
  let bracketKnown = false;
  let nextBracket = -1;
  const bracketAtOrAfter = (from: number): number => {
    if (!bracketKnown || (nextBracket !== -1 && nextBracket < from)) {
      nextBracket = value.indexOf(']', from);
      bracketKnown = true;
    }
    return nextBracket;
  };
  while (position < length) {
    const code = value.charCodeAt(position);
    let end = -1;
    if (code === 0x5b && position + 1 < length && value.charCodeAt(position + 1) === 0x5e) {
      const close = bracketAtOrAfter(position + 2);
      if (close > position + 2) end = close + 1;
    }
    if (end === -1 && code === 0xe0f0) end = markEnd(value, position, 0xe0f0, 0xe0f1);
    if (end === -1 && code === 0xe0f2) end = markEnd(value, position, 0xe0f2, 0xe0f3);
    if (end === -1 && code >= 0xe000 && code <= 0xe07f && position + 1 < length) end = position + 2;
    if (end === -1) {
      position += 1;
      continue;
    }
    parts.push(value.slice(last, position), value.slice(position, end));
    last = end;
    position = end;
  }
  parts.push(value.slice(last));
  return parts;
}

/** What a quote opens after: nothing, whitespace, an opening bracket, a dash or another opening quote. */
const OPENS_AFTER = /[\s(\[{<—–“‘]/;

/**
 * The character that decides which way a quote faces: the last one of `text`, looking past emphasis markers. In
 * `**"a"**` the quote opens as it would without the `**`; in `"so *is*"` it closes, because the `*` follows a letter.
 */
function quoteContext(text: string): string {
  let index = text.length - 1;
  while (index >= 0 && (text.charAt(index) === '*' || text.charAt(index) === '_')) index -= 1;
  return text.charAt(index);
}

/** Smartypants on one plain segment: ellipsis and dashes first, then quotes by context (`before` is the text ahead of the segment). */
function smartQuotes(context: RenderContext, value: string, before: string): string {
  let out = value.replaceAll('...', '…');
  if (context.smartDashes) out = out.replaceAll('---', '—').replaceAll('--', '–');
  let result = before;
  for (let index = 0; index < out.length; index += 1) {
    const char = out.charAt(index);
    if (char === '"') {
      const prev = quoteContext(result);
      result += prev === '' || OPENS_AFTER.test(prev) ? '“' : '”';
    } else if (char === "'") {
      const prev = quoteContext(result);
      const next = out.charAt(index + 1);
      result += /[\p{L}\p{N}]/u.test(prev) || /\p{N}/u.test(next) ? '’' : prev === '' || OPENS_AFTER.test(prev) ? '‘' : '’';
    } else {
      result += char;
    }
  }
  return result;
}

/** Educated prose text; a no-op unless smartypants is on. Code spans and URLs never reach this. */
function educated(context: RenderContext, value: string): string {
  if (!context.smartypants) return value;
  let out = '';
  for (const [index, part] of splitProtected(value).entries()) {
    out = index % 2 === 1 ? out + part : smartQuotes(context, part, out);
  }
  return out;
}

function anchor(context: RenderContext, href: string, body: string, title?: string, extra = ''): string {
  return `<a href="${escapeHtml(href)}"${title === undefined ? '' : ` title="${attributeText(context, title)}"`}${extra}>${body}</a>`;
}

/** A link that leaves the site: an absolute http(s) URL (`safeHref` already dropped `//host`). */
const EXTERNAL = /^https?:/i;

/**
 * The attributes `linkAttributes` returned, as escaped HTML in a fixed order. Only `class`, `target`, `rel` and
 * `hreflang` are read, each only as a string; `target` only as `_blank`, which forces `noopener` into `rel`.
 */
function extraAttributes(attributes: LinkAttributes | undefined): string {
  if (typeof attributes !== 'object' || attributes === null) return '';
  const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
  const blank = attributes.target === '_blank';
  let rel = text(attributes.rel);
  if (blank && !(rel ?? '').toLowerCase().split(/\s+/).includes('noopener')) rel = rel === undefined || rel.trim() === '' ? 'noopener' : `${rel.trim()} noopener`;
  let out = '';
  const klass = text(attributes.class);
  if (klass !== undefined) out += ` class="${escapeHtml(klass)}"`;
  if (blank) out += ' target="_blank"';
  if (rel !== undefined) out += ` rel="${escapeHtml(rel)}"`;
  const hreflang = text(attributes.hreflang);
  if (hreflang !== undefined) out += ` hreflang="${escapeHtml(hreflang)}"`;
  return out;
}

function footnoteRef(context: RenderContext, label: string): string | undefined {
  if (!context.footnotes.has(label)) return undefined;
  let note = context.referenced.get(label);
  if (note === undefined) context.referenced.set(label, (note = { number: context.referenced.size + 1, count: 0 }));
  note.count += 1;
  const id = `fnref-${escapeHtml(label)}${note.count === 1 ? '' : `-${note.count}`}`;
  return `<sup><a href="#fn-${escapeHtml(label)}" id="${id}" data-footnote-ref>${note.number}</a></sup>`;
}

/**
 * Text whose links are already held: bare URLs are linked and held too, then quotes, escaping and emphasis run once
 * over the whole text, and footnote references last.
 */
function text(context: RenderContext, value: string): string {
  let marked = '';
  let last = 0;
  for (const match of value.matchAll(BARE_URL)) {
    const url = match[0].startsWith('www.') ? `https://${match[0]}` : match[0];
    const href = safeUrl(context, url);
    marked += value.slice(last, match.index) + hold(context, href === undefined ? escapeHtml(match[0]) : anchor(context, href, escapeHtml(match[0])));
    last = match.index + match[0].length;
  }
  marked += value.slice(last);
  return emphasis(escapeHtml(educated(context, marked))).replace(FOOTNOTE_REF, (match, label: string) => footnoteRef(context, label) ?? match);
}

/** Text for an attribute: a code span becomes its plain text there, never markup. */
function attributeText(context: RenderContext, value: string): string {
  return escapeHtml(plainValue(context, value));
}

/** One `srcset` candidate after its URL: nothing, a width (`640w`) or a density (`2x`, `1.5x`). */
const SRCSET_DESCRIPTOR = /^(?:\d+w|\d+(?:\.\d+)?x)$/;

/** True when every candidate of a `srcset` is a URL the renderer would accept as an image `src`, with a valid descriptor. */
function safeSrcset(value: string): boolean {
  return value.split(',').every((candidate) => {
    const parts = candidate.trim().split(/\s+/);
    const url = parts[0] ?? '';
    if (url === '' || parts.length > 2 || url.startsWith('#') || /^mailto:/i.test(url) || safeHref(url) === undefined) return false;
    return parts[1] === undefined || SRCSET_DESCRIPTOR.test(parts[1]);
  });
}

/**
 * The attributes `image` returned, as escaped HTML in a fixed order. Only `width`, `height`, `srcset`, `sizes`,
 * `class` and `loading` are read: the sizes only as positive whole numbers, `srcset` only when every candidate URL
 * passes the same check as `src`, the rest only as strings.
 */
function imageAttributes(attributes: ImageAttributes | undefined): { readonly extra: string; readonly eager: boolean } {
  if (typeof attributes !== 'object' || attributes === null) return { extra: '', eager: false };
  const size = (value: unknown): number | undefined => (typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined);
  const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
  let extra = '';
  const width = size(attributes.width);
  if (width !== undefined) extra += ` width="${width}"`;
  const height = size(attributes.height);
  if (height !== undefined) extra += ` height="${height}"`;
  const srcset = text(attributes.srcset);
  if (srcset !== undefined && safeSrcset(srcset)) extra += ` srcset="${escapeHtml(srcset)}"`;
  const sizes = text(attributes.sizes);
  if (sizes !== undefined) extra += ` sizes="${escapeHtml(sizes)}"`;
  const klass = text(attributes.class);
  if (klass !== undefined) extra += ` class="${escapeHtml(klass)}"`;
  return { extra, eager: attributes.loading === 'eager' };
}

function image(context: RenderContext, src: string, alt: string, title: string | undefined): string {
  const titleAttribute = title === undefined ? '' : ` title="${attributeText(context, title)}"`;
  const { extra, eager } =
    context.image === undefined
      ? { extra: '', eager: false }
      : imageAttributes(
          context.image(
            { src, alt: plainValue(context, alt), ...(title === undefined ? {} : { title: plainValue(context, title) }) },
            { ...context.transform },
          ),
        );
  return `<img src="${escapeHtml(src)}" alt="${attributeText(context, alt)}"${extra} loading="${eager ? 'eager' : 'lazy'}" decoding="async"${titleAttribute}>`;
}

/** A link or image; an unsafe URL leaves only the text. */
function linkOrImage(context: RenderContext, bang: boolean, label: string, url: string, title: string | undefined): string {
  const href = safeUrl(context, url);
  if (bang) return href === undefined ? emphasis(escapeHtml(educated(context, label))) : image(context, href, label, title);
  const body = emphasis(escapeHtml(educated(context, label)));
  if (href === undefined) return body;
  if (context.linkAttributes === undefined) return anchor(context, href, body, title);
  const link = { href, external: EXTERNAL.test(href), ...(title === undefined ? {} : { title: plainValue(context, title) }) };
  return anchor(context, href, body, title, extraAttributes(context.linkAttributes(link, { ...context.transform })));
}

/** Reference links in text between inline links, each held as a mark; an undefined label stays as written. */
function references(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  for (const match of value.matchAll(REFERENCE)) {
    const label = match[2] as string;
    const key = referenceKey(match[3] === undefined || match[3].trim() === '' ? label : match[3]);
    const reference = label.startsWith('^') ? undefined : context.references.get(key);
    if (reference === undefined) continue;
    out += value.slice(last, match.index) + hold(context, linkOrImage(context, match[1] === '!', label, reference.url, reference.title));
    last = match.index + match[0].length;
  }
  return out + value.slice(last);
}

/** Inline and reference links, each held as a mark, then the text around them as one piece. */
function links(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  for (const match of value.matchAll(INLINE)) {
    out += references(context, value.slice(last, match.index));
    out += hold(context, linkOrImage(context, match[1] === '!', match[2] as string, match[3] as string, match[4]));
    last = match.index + match[0].length;
  }
  return text(context, out + references(context, value.slice(last)));
}

/**
 * Allowed HTML tags and `<https://...>` autolinks. An autolink is held like any link; an allowed tag still splits
 * the text, so emphasis never crosses an element boundary. Both are scanned in one linear pass.
 */
function tags(context: RenderContext, value: string): string {
  let out = '';
  let pending = '';
  let last = 0;
  let position = 0;
  for (;;) {
    const start = value.indexOf('<', position);
    if (start === -1) break;
    AUTOLINK_AT.lastIndex = start;
    const autolink = AUTOLINK_AT.exec(value);
    if (autolink !== null) {
      const href = safeUrl(context, autolink[1] as string);
      if (href !== undefined) {
        pending += value.slice(last, start) + hold(context, anchor(context, href, escapeHtml(autolink[1] as string)));
        last = start + autolink[0].length;
      }
      position = start + autolink[0].length;
      continue;
    }
    const tag = tagAt(value, start);
    if (tag === null) {
      position = start + 1;
      continue;
    }
    const html = safeTag(context.html, tag.closing, tag.name, plainValue(context, tag.attributes));
    if (html !== undefined) {
      out += links(context, entities(pending + value.slice(last, start))) + html;
      pending = '';
      last = tag.end;
    }
    position = tag.end;
  }
  return out + links(context, entities(pending + value.slice(last)));
}

/** Inline Markdown to HTML: code spans first, then allowed HTML, links, URLs, footnotes and emphasis. */
export function inline(context: RenderContext, value: string): string {
  const codes = context.codes;
  codes.length = 0;
  context.codeTexts.length = 0;
  context.held.length = 0;
  const marked = protectEscapedBackticks(value).replace(CODE, (_m, a: string | undefined, b: string | undefined) => {
    const code = (a ?? b) as string;
    const replaced =
      context.transformCodeSpan === undefined ? undefined : context.transformCodeSpan(code, { ...context.transform });
    codes.push(typeof replaced === 'string' ? replaced : `<code>${escapeHtml(code)}</code>`);
    context.codeTexts.push(code);
    return `\uE0F0${codes.length - 1}\uE0F1`;
  });
  const escaped = withoutComments(marked).replace(ESCAPABLE, (_m, char: string) => String.fromCharCode(0xe000 + char.charCodeAt(0)));
  const prepared = context.transformInline === undefined ? escaped : context.transformInline(escaped, { ...context.transform });
  return restore(context, tags(context, prepared))
    .replace(CODE_MARK, (_m, index: string) => codes[Number(index)] ?? '')
    .replace(ESCAPED, (char) => escapeHtml(unescaped(char)))
    .replaceAll(ESCAPED_BACKTICK, '`')
    .replaceAll(HARD_BREAK, '<br>');
}

/**
 * Everything `mapText` leaves alone: code span marks and raw code spans, escaped punctuation (raw or as its
 * placeholder), links and images, any bracketed label (`[text][label]`, `[label]`, `[^note]`), autolinks, HTML tags
 * and bare URLs. Built from the patterns the renderer itself scans with, so both agree on what a link is. The
 * alternation order matches the combined regex; `null` stands for the manual tag scanner.
 */
const UNMAPPED_PATTERNS: readonly (RegExp | null)[] = [
  CODE_MARK,
  CODE,
  ESCAPABLE,
  INLINE,
  REFERENCE,
  AUTOLINK,
  null,
  BARE_URL,
  /[\uE000-\uE0FF]/g,
];

interface Span {
  readonly index: number;
  readonly end: number;
  readonly text: string;
}

/**
 * Applies `fn` to the plain text of an inline Markdown source and leaves the rest byte-identical: links and images
 * (`[text](url)`, `[text][label]`, and any other bracketed label, since a shortcut reference looks the same),
 * footnote references, autolinks and bare URLs, HTML tags (their attributes included), code spans, and the
 * private-use placeholders `transformInline` sources carry for code spans and escaped punctuation. Made for
 * `transformInline`: `transformInline: (source) => mapText(source, linkTerms)`.
 *
 * `fn` gets each run of text between two skipped spans, never an empty one, and returns text, not HTML: the result
 * goes back into the Markdown source, so it is parsed and escaped like the rest (it may add Markdown such as
 * `[Tupik](/framework/)`; a tag in it is escaped unless the `html` option allows the element). Emphasis markers are
 * not skipped: `**`, `*`, `_` and `~~` arrive inside the runs and must be returned for the emphasis pass that
 * follows, and a run can hold only one side of a pair when a link sits between them. The text between an opening
 * and a closing HTML tag is a run like any other.
 */
export function mapText(source: string, fn: (text: string) => string): string {
  // Private copies per call: `exec` advances `lastIndex`, and a callback may throw or reenter the renderer before it
  // finishes, so the shared patterns above must never carry scan state from one call into another.
  const patterns = UNMAPPED_PATTERNS.map((pattern) => (pattern === null ? null : new RegExp(pattern.source, pattern.flags)));
  const cached: (Span | null | undefined)[] = new Array(patterns.length);
  let out = '';
  let last = 0;
  for (;;) {
    let best: Span | null = null;
    for (let step = 0; step < patterns.length; step += 1) {
      let found = cached[step];
      if (found === undefined || (found !== null && found.index < last)) {
        const pattern = patterns[step] ?? null;
        if (pattern === null) {
          const tag = nextTag(source, last);
          found = tag === null ? null : { index: tag.index, end: tag.end, text: tag.raw };
        } else {
          pattern.lastIndex = last;
          const match = pattern.exec(source);
          found = match === null ? null : { index: match.index, end: match.index + match[0].length, text: match[0] };
        }
        cached[step] = found;
      }
      if (found !== null && (best === null || found.index < best.index)) {
        best = found;
        if (best.index === last) break;
      }
    }
    if (best === null) break;
    if (best.index > last) out += fn(source.slice(last, best.index));
    out += best.text;
    last = best.end;
  }
  return last < source.length ? out + fn(source.slice(last)) : out;
}

/** Plain text of inline Markdown, used for heading ids and the table of contents. */
export function plain(value: string): string {
  return protectEscapedBackticks(value)
    .replace(CODE, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(PLAIN_IMAGE, '$1')
    .replace(PLAIN_LINK, '$1')
    .replace(PLAIN_REFERENCE, '$1')
    .replace(STRONG_EM, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(STRONG, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(EM, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(STRIKE, '$1')
    .replace(ESCAPABLE, '$1')
    .replaceAll(ESCAPED_BACKTICK, '`')
    .replace(ENTITY, (match, hex: string | undefined, decimal: string | undefined, name: string | undefined) => decodeEntity(hex, decimal, name) ?? match);
}
