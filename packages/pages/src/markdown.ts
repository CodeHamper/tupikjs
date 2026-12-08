import { escapeHtml } from './render.js';
import { safeHref } from './url.js';

/** Options shared by `renderMarkdown`, `renderMarkdownWithToc` and `defineCollection`. */
export interface MarkdownOptions {
  /** Give every heading an `id` for in-page anchors (default false). */
  readonly headingIds?: boolean;
}

/** One heading of the table of contents. */
export interface MarkdownHeading {
  readonly depth: number;
  readonly id: string;
  /** Plain text of the heading, not HTML: render it as text (JSX escapes it), never as markup. */
  readonly text: string;
}

/** A rendered document: its HTML and the headings found while rendering it. */
export interface MarkdownDocument {
  readonly html: string;
  readonly toc: readonly MarkdownHeading[];
}

// Every scan stops at the next opening delimiter (`[` for a label, `](` for a URL, an opening `_` or `__` for
// emphasis): a failed match then costs the distance to that delimiter, so hostile text stays linear, not quadratic.
const INLINE = /(!?)\[([^[\]]*)\]\(((?:(?!\]\()[^)\s])+)(?:\s+"([^"]*)")?\)/g;
const PLAIN_IMAGE = /!\[([^[\]]*)\]\((?:(?!\]\()[^)])*\)/g;
const PLAIN_LINK = /\[([^[\]]*)\]\((?:(?!\]\()[^)])*\)/g;
const STRONG = /\*\*(.+?)\*\*|(?<!\w)__((?:(?!(?<!\w)__).)+?)__(?!\w)/g;
const EM = /\*(.+?)\*|(?<!\w)_((?:(?!(?<!\w)_).)+?)_(?!\w)/g;
const CODE = /`([^`]+)`/g;
/** Deeper `>` levels stay as text: each level is one recursion. */
const MAX_QUOTE_DEPTH = 32;

function emphasis(escaped: string): string {
  return escaped
    .replace(STRONG, (_m, a: string | undefined, b: string | undefined) => `<strong>${a ?? b ?? ''}</strong>`)
    .replace(EM, (_m, a: string | undefined, b: string | undefined) => `<em>${a ?? b ?? ''}</em>`);
}

function image(src: string, alt: string, title: string | undefined): string {
  const titleAttribute = title === undefined ? '' : ` title="${escapeHtml(title)}"`;
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"${titleAttribute}>`;
}

function links(text: string): string {
  let out = '';
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    out += emphasis(escapeHtml(text.slice(last, match.index)));
    const label = match[2] as string;
    const href = safeHref(match[3] as string);
    const title = match[4];
    if (match[1] === '!') {
      out += href === undefined ? emphasis(escapeHtml(label)) : image(href, label, title);
    } else {
      const body = emphasis(escapeHtml(label));
      out += href === undefined ? body : `<a href="${escapeHtml(href)}"${title === undefined ? '' : ` title="${escapeHtml(title)}"`}>${body}</a>`;
    }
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
// A pipe is required so a bare `---` line stays a paragraph; one hyphen per cell is enough, as in GFM.
const TABLE_DELIMITER = /^(?=.*\|)\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** A line pair that starts a table: the header has a pipe, the next line is its alignment row and both have the same number of cells. */
function tableAt(lines: readonly string[], index: number): boolean {
  const line = lines[index];
  const next = lines[index + 1];
  return (
    line !== undefined &&
    next !== undefined &&
    line.includes('|') &&
    TABLE_DELIMITER.test(next) &&
    cells(line).length === cells(next).length
  );
}

/** `| a | b |` and `a | b` both become `['a', 'b']`; `\|` is a pipe inside a cell, as in GFM. */
function cells(line: string): string[] {
  let value = line.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
  return value.split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'));
}

function alignment(cell: string): 'left' | 'center' | 'right' | undefined {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return undefined;
}

function table(lines: readonly string[], start: number): { html: string; next: number } {
  const aligns = cells(lines[start + 1] as string).map(alignment);
  const row = (values: string[], tag: 'th' | 'td'): string =>
    '<tr>' +
    aligns
      .map((align, index) => `<${tag}${align === undefined ? '' : ` align="${align}"`}>${inline(values[index] ?? '')}</${tag}>`)
      .join('') +
    '</tr>';
  const head = row(cells(lines[start] as string), 'th');
  const body: string[] = [];
  let i = start + 2;
  for (; i < lines.length; i += 1) {
    const line = lines[i] as string;
    if (line.trim() === '' || !line.includes('|')) break;
    body.push(row(cells(line), 'td'));
  }
  const rows = body.length === 0 ? '' : `\n<tbody>\n${body.join('\n')}\n</tbody>`;
  return { html: `<table>\n<thead>\n${head}\n</thead>${rows}\n</table>`, next: i };
}

/** Plain text of inline Markdown, used for heading ids and the table of contents. */
function plain(text: string): string {
  return text
    .replace(CODE, '$1')
    .replace(PLAIN_IMAGE, '$1')
    .replace(PLAIN_LINK, '$1')
    .replace(STRONG, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '')
    .replace(EM, (_m, a: string | undefined, b: string | undefined) => a ?? b ?? '');
}

/** Lowercase ASCII slug: accents are removed, a few letters without a decomposition are folded and every run of other characters becomes one dash. */
function slug(text: string): string {
  const base = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base === '' ? 'section' : base;
}

interface RenderState {
  readonly headingIds: boolean;
  readonly toc: MarkdownHeading[];
  readonly ids: Set<string>;
}

function heading(state: RenderState, level: number, text: string): string {
  const content = plain(text);
  const base = slug(content);
  let id = base;
  for (let suffix = 2; state.ids.has(id); suffix += 1) id = `${base}-${suffix}`;
  state.ids.add(id);
  state.toc.push({ depth: level, id, text: content });
  const attribute = state.headingIds ? ` id="${escapeHtml(id)}"` : '';
  return `<h${level}${attribute}>${inline(text)}</h${level}>`;
}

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

function blocks(lines: readonly string[], state: RenderState, depth = 0): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    const fence = FENCE.exec(line);
    const headingMatch = HEADING.exec(line);
    if (line.trim() === '') i += 1;
    else if (fence !== null) {
      const code: string[] = [];
      for (i += 1; i < lines.length && !FENCE.test(lines[i] as string); i += 1) code.push(lines[i] as string);
      i += 1;
      const lang = fence[1] === '' ? '' : ` class="language-${fence[1]}"`;
      out.push(`<pre><code${lang}>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (headingMatch !== null) {
      const level = (headingMatch[1] as string).length;
      out.push(heading(state, level, headingMatch[2] as string));
      i += 1;
    } else if (tableAt(lines, i)) {
      const parsed = table(lines, i);
      out.push(parsed.html);
      i = parsed.next;
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE.test(lines[i] as string); i += 1) quoted.push((QUOTE.exec(lines[i] as string) as RegExpExecArray)[1] as string);
      out.push(
        depth < MAX_QUOTE_DEPTH
          ? `<blockquote>${blocks(quoted, state, depth + 1)}</blockquote>`
          : `<p>${inline(quoted.map((quotedLine) => quotedLine.trim()).join('\n'))}</p>`,
      );
    } else if (BULLET.test(line) || ORDERED.test(line)) {
      const tag = BULLET.test(line) ? 'ul' : 'ol';
      const list = listOf(lines, i, tag === 'ul' ? BULLET : ORDERED);
      out.push(`<${tag}>${list.html}</${tag}>`);
      i = list.next;
    } else {
      const text: string[] = [];
      for (
        ;
        i < lines.length &&
        (lines[i] as string).trim() !== '' &&
        !FENCE.test(lines[i] as string) &&
        !HEADING.test(lines[i] as string) &&
        !tableAt(lines, i) &&
        !QUOTE.test(lines[i] as string) &&
        !BULLET.test(lines[i] as string) &&
        !ORDERED.test(lines[i] as string);
        i += 1
      ) {
        text.push((lines[i] as string).trim());
      }
      out.push(`<p>${inline(text.join('\n'))}</p>`);
    }
  }
  return out.join('\n');
}

function render(source: string, options: MarkdownOptions | undefined): MarkdownDocument {
  const state: RenderState = { headingIds: options?.headingIds ?? false, toc: [], ids: new Set() };
  const html = blocks(source.split(/\r\n|\n|\r/), state);
  return { html, toc: state.toc };
}

/**
 * Small Markdown to HTML renderer, safe by construction: every character of raw HTML is escaped, link and image URLs
 * are limited to http(s), mailto, `#` and relative paths. Headings, paragraphs, emphasis, inline and fenced code,
 * links, images, GFM tables, flat lists and blockquotes.
 */
export function renderMarkdown(source: string, options?: MarkdownOptions): string {
  return render(source, options).html;
}

/** Like `renderMarkdown`, with heading ids on by default and the table of contents of the document. */
export function renderMarkdownWithToc(source: string, options?: MarkdownOptions): MarkdownDocument {
  return render(source, { ...(options ?? {}), headingIds: options?.headingIds ?? true });
}
