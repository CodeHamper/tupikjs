import { escapeHtml } from '../render.js';
import { isLineTerminator, isSpaceTab } from './chars.js';
import { fencedCode, isFence } from './code.js';
import type { RenderContext } from './context.js';
import { MAX_DEPTH } from './context.js';
import { BLOCK_ELEMENTS, htmlLine } from './html.js';
import { HARD_BREAK, inline, plain } from './inline.js';
import { list, matchItem } from './lists.js';
import { uniqueSlug } from './slug.js';
import { table, tableAt } from './table.js';

const QUOTE = /^ {0,3}>[ ]?(.*)$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const HTML_START = /^ {0,3}<\/?([a-zA-Z][a-zA-Z0-9-]*)(?=[\s/>]|$)/;
/** `===` or `---` under paragraph text makes it a heading of level 1 or 2. */
const SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
const INDENTED = /^(?: {4}|\t)/;
const COMMENT_START = /^ {0,3}<!--/;

/** Drops every `<...>` span, including one that contains another `<`, in one linear scan. */
function stripTags(html: string): string {
  let out = '';
  let last = 0;
  let position = 0;
  for (;;) {
    const start = html.indexOf('<', position);
    if (start === -1) break;
    const end = html.indexOf('>', start + 1);
    if (end === -1) break;
    out += html.slice(last, start);
    last = end + 1;
    position = last;
  }
  return out + html.slice(last);
}

/**
 * ATX heading, preserving the original captures: up to 3 spaces, 1-6 `#`, optional whitespace and text, an
 * optional closing `#` run preceded by whitespace, and trailing spaces/tabs. Manual to stay linear on long runs of
 * spaces/tabs and to fail (as before) on lines holding a line terminator.
 */
function matchHeading(line: string): { level: number; text: string } | null {
  const length = line.length;
  let i = 0;
  while (i < 3 && i < length && line.charCodeAt(i) === 0x20) i += 1;
  if (i >= length || line.charCodeAt(i) !== 0x23) return null;
  const hashStart = i;
  while (i < length && line.charCodeAt(i) === 0x23) i += 1;
  const level = i - hashStart;
  if (level > 6) return null;
  if (i === length) return { level, text: '' };
  if (!isSpaceTab(line.charCodeAt(i))) return null;
  while (i < length && isSpaceTab(line.charCodeAt(i))) i += 1;
  if (i === length) return { level, text: '' };
  const restStart = i;
  for (let j = i; j < length; j += 1) if (isLineTerminator(line.charCodeAt(j))) return null;
  let trailStart = length;
  while (trailStart > restStart && isSpaceTab(line.charCodeAt(trailStart - 1))) trailStart -= 1;
  const lastNonSpace = trailStart - 1;
  if (line.charCodeAt(lastNonSpace) === 0x23) {
    let hashRunStart = lastNonSpace;
    while (hashRunStart > restStart && line.charCodeAt(hashRunStart - 1) === 0x23) hashRunStart -= 1;
    if (hashRunStart > restStart && isSpaceTab(line.charCodeAt(hashRunStart - 1))) {
      let spaceStart = hashRunStart;
      while (spaceStart > restStart && isSpaceTab(line.charCodeAt(spaceStart - 1))) spaceStart -= 1;
      return { level, text: line.slice(restStart, spaceStart) };
    }
  }
  return { level, text: line.slice(restStart, trailStart) };
}

/** Visible text of a rendered heading: tags dropped, entities decoded (smartypants and transforms already applied). */
function visibleText(html: string): string {
  return stripTags(html)
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

/**
 * TOC text of a rendered heading. A transformed code span contributes its raw code text, not the
 * decoration its HTML carries (as the plain-text paths do via `codeTexts`): swap each transformed
 * span back to its escaped code text before reading the visible text.
 */
function tocText(context: RenderContext, html: string): string {
  let out = html;
  if (context.transformCodeSpan !== undefined) {
    context.codes.forEach((spanHtml, i) => {
      const raw = context.codeTexts[i] ?? '';
      if (spanHtml !== `<code>${escapeHtml(raw)}</code>`) out = out.replace(spanHtml, escapeHtml(raw));
    });
  }
  return visibleText(out);
}

function heading(context: RenderContext, level: number, text: string): string {
  const content = plain(text);
  const id = uniqueSlug(content, context.slugs, context.ids);
  const attribute = context.headingIds ? ` id="${escapeHtml(id)}"` : '';
  context.transform.heading = true;
  const html = inline(context, text);
  context.transform.heading = false;
  context.toc.push({ depth: level, id, text: tocText(context, html) });
  return `<h${level}${attribute}>${html}</h${level}>`;
}

/** True when a line ends with two or more spaces or with a backslash (a hard line break). */
function hasTrailingBreak(line: string): boolean {
  const length = line.length;
  if (length === 0) return false;
  if (line.charCodeAt(length - 1) === 0x5c) return true;
  return length >= 2 && line.charCodeAt(length - 1) === 0x20 && line.charCodeAt(length - 2) === 0x20;
}

function htmlBlockAt(context: RenderContext, line: string): boolean {
  const match = HTML_START.exec(line);
  if (match === null) return false;
  const name = (match[1] as string).toLowerCase();
  return BLOCK_ELEMENTS.has(name) && context.html.allowed.has(name);
}

/** True for a line that starts a block other than a paragraph; `---` is left to underline a heading. */
function interrupts(context: RenderContext, lines: readonly string[], i: number): boolean {
  const line = lines[i] as string;
  const item = matchItem(line);
  return (
    isFence(line) ||
    matchHeading(line) !== null ||
    tableAt(lines, i) ||
    QUOTE.test(line) ||
    (RULE.test(line) && !line.trim().startsWith('-')) ||
    (item !== null && item.content.trim() !== '') ||
    htmlBlockAt(context, line)
  );
}

/**
 * Lines of a paragraph, trimmed; a line ending in two spaces or a backslash breaks before the next one. An `===` or
 * `---` line under it ends it as a heading (`level`).
 */
function paragraph(context: RenderContext, lines: readonly string[], start: number): { text: string; next: number; level?: number } {
  let i = start;
  let level: number | undefined;
  for (; i < lines.length && (lines[i] as string).trim() !== ''; i += 1) {
    const underline = i === start ? null : SETEXT.exec(lines[i] as string);
    if (underline !== null) {
      level = (underline[1] as string).startsWith('=') ? 1 : 2;
      break;
    }
    if (i !== start && interrupts(context, lines, i)) break;
  }
  const raw = lines.slice(start, i);
  const text = raw.map((line, index) =>
    index < raw.length - 1 && hasTrailingBreak(line) ? line.trim().replace(/\\$/, '').trimEnd() + HARD_BREAK : line.trim(),
  );
  return level === undefined ? { text: text.join('\n'), next: i } : { text: text.join('\n'), next: i + 1, level };
}

/** An indented code block: 4 spaces or a tab, blank lines inside kept, trailing ones dropped. */
function indentedCode(lines: readonly string[], start: number): { html: string; next: number } {
  const code: string[] = [];
  let i = start;
  for (; i < lines.length && (INDENTED.test(lines[i] as string) || (lines[i] as string).trim() === ''); i += 1) {
    code.push((lines[i] as string).replace(INDENTED, ''));
  }
  while (code.length > 0 && (code[code.length - 1] as string).trim() === '') code.pop();
  return { html: `<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`, next: i };
}

/** The line where the comment opened on line `start` closes, or -1. */
function closingLine(lines: readonly string[], start: number): number {
  const first = lines[start] as string;
  if (first.includes('-->', first.indexOf('<!--') + 4)) return start;
  for (let i = start + 1; i < lines.length; i += 1) if ((lines[i] as string).includes('-->')) return i;
  return -1;
}

/** Block Markdown to HTML. `tight` renders paragraphs without `<p>`, as in the items of a tight list. */
export function blocks(lines: readonly string[], context: RenderContext, depth = 0, tight = false): string {
  const out: string[] = [];
  // A `---` line never continues a list item lazily: it is a rule, not a heading underline.
  const startsBlock = (line: string): boolean => interrupts(context, [line], 0) || RULE.test(line);
  let i = 0;
  // Once a comment has no `-->` after it, none later does: stop looking, so unclosed comments stay linear.
  let commentsClose = true;
  while (i < lines.length) {
    const line = lines[i] as string;
    const headingMatch = matchHeading(line);
    const commentEnd = commentsClose && COMMENT_START.test(line) ? closingLine(lines, i) : -1;
    if (commentsClose && COMMENT_START.test(line) && commentEnd === -1) commentsClose = false;
    if (line.trim() === '') i += 1;
    else if (commentEnd !== -1) i = commentEnd + 1;
    else if (INDENTED.test(line)) {
      const code = indentedCode(lines, i);
      out.push(code.html);
      i = code.next;
    } else if (isFence(line)) {
      const code = fencedCode(lines, i, context.highlight);
      out.push(code.html);
      i = code.next;
    } else if (headingMatch !== null) {
      out.push(heading(context, headingMatch.level, headingMatch.text));
      i += 1;
    } else if (tableAt(lines, i)) {
      const parsed = table(context, lines, i);
      out.push(parsed.html);
      i = parsed.next;
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE.test(lines[i] as string); i += 1) quoted.push((QUOTE.exec(lines[i] as string) as RegExpExecArray)[1] as string);
      out.push(
        depth < MAX_DEPTH
          ? `<blockquote>${blocks(quoted, context, depth + 1)}</blockquote>`
          : `<p>${inline(context, quoted.map((quotedLine) => quotedLine.trim()).join('\n'))}</p>`,
      );
    } else if (RULE.test(line)) {
      out.push('<hr>');
      i += 1;
    } else if (matchItem(line) !== null) {
      const parsed = list(context, lines, i, depth, blocks, startsBlock);
      out.push(parsed.html);
      i = parsed.next;
    } else if (htmlBlockAt(context, line)) {
      const html: string[] = [];
      for (; i < lines.length && (lines[i] as string).trim() !== ''; i += 1) html.push(htmlLine(context.html, (lines[i] as string).trim()));
      const block = html.filter((htmlLine) => htmlLine !== '').join('\n');
      if (block !== '') out.push(block);
    } else {
      const parsed = paragraph(context, lines, i);
      if (parsed.level !== undefined) out.push(heading(context, parsed.level, parsed.text));
      else out.push(tight ? inline(context, parsed.text) : `<p>${inline(context, parsed.text)}</p>`);
      i = parsed.next;
    }
  }
  return out.join('\n');
}
