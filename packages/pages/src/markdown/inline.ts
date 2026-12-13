import { escapeHtml } from '../render.js';
import { safeHref } from '../url.js';
import type { RenderContext } from './context.js';
import { decodeEntity, ENTITY, entities } from './entities.js';
import { safeTag, TAG, withoutComments } from './html.js';
import { referenceKey } from './references.js';

// Every scan stops at the next opening delimiter (`[` for a label, `](` for a URL, an opening `_` or `__` for
// emphasis): a failed match then costs the distance to that delimiter, so hostile text stays linear, not quadratic.
/** A link or image; the URL may hold one level of balanced parentheses, as in `/wiki/Rust_(language)`. */
const INLINE = /(!?)\[([^[\]]*)\]\(((?:(?!\]\()(?:[^()\s]|\([^()\s]*\)))+)(?:\s+"([^"]*)")?\)/g;
const PLAIN_IMAGE = /!\[([^[\]]*)\]\((?:(?!\]\()(?:[^()]|\([^()]*\)))*\)/g;
const PLAIN_LINK = /\[([^[\]]*)\]\((?:(?!\]\()(?:[^()]|\([^()]*\)))*\)/g;
/** `[text][label]`, `[label][]` or `[label]`, resolved only when the label is defined. */
const REFERENCE = /(!?)\[([^[\]]*)\](?:\[([^[\]]*)\])?/g;
const PLAIN_REFERENCE = /\[([^[\]^][^[\]]*)\]\[[^[\]]*\]/g;
/** `***x***` and `___x___`: emphasis around strong, matched before either so the tags nest. */
const STRONG_EM = /\*\*\*(?!\*)(.+?)\*\*\*|(?<!\w)___((?:(?!(?<!\w)___).)+?)___(?!\w)/g;
const STRONG = /\*\*(.+?)\*\*|(?<!\w)__((?:(?!(?<!\w)__).)+?)__(?!\w)/g;
const EM = /\*(.+?)\*|(?<!\w)_((?:(?!(?<!\w)_).)+?)_(?!\w)/g;
const STRIKE = /~~(?!~)(.+?)~~/g;
const CODE = /``(?!`)(.+?)``|`([^`]+)`/g;
const AUTOLINK = /<((?:https?|mailto):[^\s<>]+)>/g;
// A bare URL ends before trailing punctuation, as in GFM: `see https://a.dev.` links `https://a.dev`.
const BARE_URL = /\b(?:https?:\/\/|www\.)[^\s<]*[^\s<?!.,:;*_~'")\]]/g;
const FOOTNOTE_REF = /\[\^([^\]\s\uE0F0]{1,100})\]/g;
const ESCAPABLE = /\\([!-/:-@[-`{-~])/g;
/** Escaped punctuation rides as a private-use character, so emphasis and links never see it. */
const ESCAPED = /[-]/g;
/** A code span held out of the text: `\uE0F0` + its index + `\uE0F1`, so `**\`x\`**` is still bold. */
const CODE_MARK = /\uE0F0(\d+)\uE0F1/g;
/** A hard line break inside a paragraph (two trailing spaces or a backslash). */
export const HARD_BREAK = '';

/** The real characters behind escaped punctuation: a URL is checked as the browser will read it. */
function unescaped(value: string): string {
  return value.replace(ESCAPED, (char) => String.fromCharCode(char.charCodeAt(0) - 0xe000));
}

/** A value as plain text: code spans back to their text, escapes undone. For URLs and attributes, never markup. */
function plainValue(context: RenderContext, value: string): string {
  return unescaped(value.replace(CODE_MARK, (_m, index: string) => plainCode(context.codes[Number(index)] ?? '')));
}

function plainCode(html: string): string {
  return html.slice('<code>'.length, -'</code>'.length).replace(/&#(\d+);/g, (_m, code: string) => String.fromCharCode(Number(code)));
}

/** `safeHref` on the URL as the browser will read it. */
function safeUrl(context: RenderContext, value: string): string | undefined {
  return safeHref(plainValue(context, value));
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

/** Spans `educated` must leave byte-identical: footnote references and escaped-punctuation placeholders. */
const PROTECTED = /(\[\^[^\]]+\]|[\uE000-\uE0FF][\s\S])/g;

/** Smartypants on one plain segment: ellipsis and dashes first, then quotes by context. */
function smartQuotes(context: RenderContext, value: string): string {
  let out = value.replaceAll('...', '…');
  if (context.smartDashes) out = out.replaceAll('---', '—').replaceAll('--', '–');
  let result = '';
  for (let index = 0; index < out.length; index += 1) {
    const char = out.charAt(index);
    if (char === '"') {
      const prev = result.charAt(result.length - 1);
      result += prev === '' || /[\s(\[{<—–“‘]/.test(prev) ? '“' : '”';
    } else if (char === "'") {
      const prev = result.charAt(result.length - 1);
      const next = out.charAt(index + 1);
      result += /[\p{L}\p{N}]/u.test(prev) || /\p{N}/u.test(next) ? '’' : prev === '' || /[\s(\[{<—–“‘]/.test(prev) ? '‘' : '’';
    } else {
      result += char;
    }
  }
  return result;
}

/** Educated prose text; a no-op unless smartypants is on. Code spans and URLs never reach this. */
function educated(context: RenderContext, value: string): string {
  if (!context.smartypants) return value;
  return value
    .split(PROTECTED)
    .map((part, index) => (index % 2 === 1 ? part : smartQuotes(context, part)))
    .join('');
}

function anchor(context: RenderContext, href: string, body: string, title?: string): string {
  return `<a href="${escapeHtml(href)}"${title === undefined ? '' : ` title="${attributeText(context, title)}"`}>${body}</a>`;
}

function footnoteRef(context: RenderContext, label: string): string | undefined {
  if (!context.footnotes.has(label)) return undefined;
  let note = context.referenced.get(label);
  if (note === undefined) context.referenced.set(label, (note = { number: context.referenced.size + 1, count: 0 }));
  note.count += 1;
  const id = `fnref-${escapeHtml(label)}${note.count === 1 ? '' : `-${note.count}`}`;
  return `<sup><a href="#fn-${escapeHtml(label)}" id="${id}" data-footnote-ref>${note.number}</a></sup>`;
}

/** Text without links: escaped, bare URLs linked, footnote references and emphasis applied. */
function text(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  const words = (part: string): string =>
    emphasis(escapeHtml(educated(context, part))).replace(FOOTNOTE_REF, (match, label: string) => footnoteRef(context, label) ?? match);
  for (const match of value.matchAll(BARE_URL)) {
    const url = match[0].startsWith('www.') ? `https://${match[0]}` : match[0];
    const href = safeUrl(context, url);
    out += words(value.slice(last, match.index)) + (href === undefined ? escapeHtml(match[0]) : anchor(context, href, escapeHtml(match[0])));
    last = match.index + match[0].length;
  }
  return out + words(value.slice(last));
}

/** Text for an attribute: a code span becomes its plain text there, never markup. */
function attributeText(context: RenderContext, value: string): string {
  return escapeHtml(plainValue(context, value));
}

function image(context: RenderContext, src: string, alt: string, title: string | undefined): string {
  const titleAttribute = title === undefined ? '' : ` title="${attributeText(context, title)}"`;
  return `<img src="${escapeHtml(src)}" alt="${attributeText(context, alt)}" loading="lazy" decoding="async"${titleAttribute}>`;
}

/** A link or image; an unsafe URL leaves only the text. */
function linkOrImage(context: RenderContext, bang: boolean, label: string, url: string, title: string | undefined): string {
  const href = safeUrl(context, url);
  if (bang) return href === undefined ? emphasis(escapeHtml(educated(context, label))) : image(context, href, label, title);
  const body = emphasis(escapeHtml(educated(context, label)));
  return href === undefined ? body : anchor(context, href, body, title);
}

/** Reference links in text between inline links; an undefined label stays as written. */
function references(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  for (const match of value.matchAll(REFERENCE)) {
    const label = match[2] as string;
    const key = referenceKey(match[3] === undefined || match[3].trim() === '' ? label : match[3]);
    const reference = label.startsWith('^') ? undefined : context.references.get(key);
    if (reference === undefined) continue;
    out += text(context, value.slice(last, match.index)) + linkOrImage(context, match[1] === '!', label, reference.url, reference.title);
    last = match.index + match[0].length;
  }
  return out + text(context, value.slice(last));
}

function links(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  for (const match of value.matchAll(INLINE)) {
    out += references(context, value.slice(last, match.index));
    out += linkOrImage(context, match[1] === '!', match[2] as string, match[3] as string, match[4]);
    last = match.index + match[0].length;
  }
  return out + references(context, value.slice(last));
}



/** Allowed HTML tags and `<https://...>` autolinks; the text between goes to `links`. */
function tags(context: RenderContext, value: string): string {
  let out = '';
  let last = 0;
  const pattern = new RegExp(`${AUTOLINK.source}|${TAG.source}`, 'g');
  for (const match of value.matchAll(pattern)) {
    let html: string | undefined;
    if (match[1] !== undefined) {
      const href = safeUrl(context, match[1]);
      html = href === undefined ? undefined : anchor(context, href, escapeHtml(match[1]));
    } else html = safeTag(context.html, match[2] === '/', match[3] as string, plainValue(context, match[4] as string));
    if (html === undefined) continue;
    out += links(context, entities(value.slice(last, match.index))) + html;
    last = match.index + match[0].length;
  }
  return out + links(context, entities(value.slice(last)));
}

/** Inline Markdown to HTML: code spans first, then allowed HTML, links, URLs, footnotes and emphasis. */
export function inline(context: RenderContext, value: string): string {
  const codes = context.codes;
  codes.length = 0;
  const marked = value.replace(CODE, (_m, a: string | undefined, b: string | undefined) => {
    codes.push(`<code>${escapeHtml((a ?? b) as string)}</code>`);
    return `\uE0F0${codes.length - 1}\uE0F1`;
  });
  const escaped = withoutComments(marked).replace(ESCAPABLE, (_m, char: string) => String.fromCharCode(0xe000 + char.charCodeAt(0)));
  const prepared = context.transformInline === undefined ? escaped : context.transformInline(escaped, { ...context.transform });
  const out = tags(context, prepared);
  return out
    .replace(CODE_MARK, (_m, index: string) => codes[Number(index)] ?? '')
    .replace(ESCAPED, (char) => escapeHtml(unescaped(char)))
    .replaceAll(HARD_BREAK, '<br>');
}

/** Plain text of inline Markdown, used for heading ids and the table of contents. */
export function plain(value: string): string {
  return value
    .replace(CODE, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(PLAIN_IMAGE, '$1')
    .replace(PLAIN_LINK, '$1')
    .replace(PLAIN_REFERENCE, '$1')
    .replace(STRONG_EM, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(STRONG, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(EM, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(STRIKE, '$1')
    .replace(ESCAPABLE, '$1')
    .replace(ENTITY, (match, hex: string | undefined, decimal: string | undefined, name: string | undefined) => decodeEntity(hex, decimal, name) ?? match);
}
