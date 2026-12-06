import { escapeHtml } from './render.js';

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const SAFE_SCHEME = /^(?:https?|mailto):/i;
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const CODE = /`([^`]+)`/g;

/** Keeps http(s), mailto, `#` and relative hrefs; everything with another scheme (or control characters) is dropped. */
function safeHref(href: string): string | undefined {
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f]/.test(href)) return undefined;
  if (SCHEME.test(href)) return SAFE_SCHEME.test(href) ? href : undefined;
  return href;
}

function emphasis(escaped: string): string {
  return escaped
    .replace(/\*\*(.+?)\*\*|(?<!\w)__(.+?)__(?!\w)/g, (_m, a: string | undefined, b: string | undefined) => `<strong>${a ?? b ?? ''}</strong>`)
    .replace(/\*(.+?)\*|(?<!\w)_(.+?)_(?!\w)/g, (_m, a: string | undefined, b: string | undefined) => `<em>${a ?? b ?? ''}</em>`);
}

function links(text: string): string {
  let out = '';
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    out += emphasis(escapeHtml(text.slice(last, match.index)));
    const label = emphasis(escapeHtml(match[1] as string));
    const href = safeHref(match[2] as string);
    out += href === undefined ? label : `<a href="${escapeHtml(href)}">${label}</a>`;
    last = match.index + match[0].length;
  }
  return out + emphasis(escapeHtml(text.slice(last)));
}

/** Inline Markdown to HTML; all raw HTML in the text is escaped. */
function inline(text: string): string {
  let out = '';
  let last = 0;
  for (const match of text.matchAll(CODE)) {
    out += links(text.slice(last, match.index)) + `<code>${escapeHtml(match[1] as string)}</code>`;
    last = match.index + match[0].length;
  }
  return out + links(text.slice(last));
}

const FENCE = /^```\s*([\w-]*)\s*$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const ORDERED = /^\s*\d+[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;

function listOf(lines: readonly string[], start: number, pattern: RegExp): { html: string; next: number } {
  const items: string[] = [];
  let i = start;
  for (; i < lines.length; i += 1) {
    const match = pattern.exec(lines[i] as string);
    if (match === null) break;
    items.push(`<li>${inline(match[1] as string)}</li>`);
  }
  return { html: items.join(''), next: i };
}

function blocks(lines: readonly string[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    const fence = FENCE.exec(line);
    const heading = HEADING.exec(line);
    if (line.trim() === '') i += 1;
    else if (fence !== null) {
      const code: string[] = [];
      for (i += 1; i < lines.length && !FENCE.test(lines[i] as string); i += 1) code.push(lines[i] as string);
      i += 1;
      const lang = fence[1] === '' ? '' : ` class="language-${fence[1]}"`;
      out.push(`<pre><code${lang}>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (heading !== null) {
      const level = (heading[1] as string).length;
      out.push(`<h${level}>${inline(heading[2] as string)}</h${level}>`);
      i += 1;
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE.test(lines[i] as string); i += 1) quoted.push((QUOTE.exec(lines[i] as string) as RegExpExecArray)[1] as string);
      out.push(`<blockquote>${blocks(quoted)}</blockquote>`);
    } else if (BULLET.test(line) || ORDERED.test(line)) {
      const tag = BULLET.test(line) ? 'ul' : 'ol';
      const list = listOf(lines, i, tag === 'ul' ? BULLET : ORDERED);
      out.push(`<${tag}>${list.html}</${tag}>`);
      i = list.next;
    } else {
      const text: string[] = [];
      for (; i < lines.length && (lines[i] as string).trim() !== '' && !FENCE.test(lines[i] as string) && !HEADING.test(lines[i] as string) && !QUOTE.test(lines[i] as string) && !BULLET.test(lines[i] as string) && !ORDERED.test(lines[i] as string); i += 1) {
        text.push((lines[i] as string).trim());
      }
      out.push(`<p>${inline(text.join('\n'))}</p>`);
    }
  }
  return out.join('\n');
}

/**
 * Small Markdown to HTML renderer, safe by construction: every character of raw HTML is escaped, link hrefs are
 * limited to http(s), mailto, `#` and relative paths. Headings, paragraphs, emphasis, inline and fenced code, links,
 * flat lists and blockquotes.
 */
export function renderMarkdown(source: string): string {
  return blocks(source.split(/\r\n|\n|\r/));
}
