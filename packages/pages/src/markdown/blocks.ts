import { escapeHtml } from '../render.js';
import { fencedCode, FENCE } from './code.js';
import type { RenderContext } from './context.js';
import { MAX_DEPTH } from './context.js';
import { BLOCK_ELEMENTS, htmlLine } from './html.js';
import { HARD_BREAK, inline, plain } from './inline.js';
import { ITEM, list } from './lists.js';
import { uniqueSlug } from './slug.js';
import { table, tableAt } from './table.js';

const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const QUOTE = /^ {0,3}>[ ]?(.*)$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const HTML_START = /^ {0,3}<\/?([a-zA-Z][a-zA-Z0-9-]*)(?=[\s/>]|$)/;
const TRAILING_BREAK = /(?: {2,}|\\)$/;

function heading(context: RenderContext, level: number, text: string): string {
  const content = plain(text);
  const id = uniqueSlug(content, context.slugs, context.ids);
  context.toc.push({ depth: level, id, text: content });
  const attribute = context.headingIds ? ` id="${escapeHtml(id)}"` : '';
  return `<h${level}${attribute}>${inline(context, text)}</h${level}>`;
}

function htmlBlockAt(context: RenderContext, line: string): boolean {
  const match = HTML_START.exec(line);
  if (match === null) return false;
  const name = (match[1] as string).toLowerCase();
  return BLOCK_ELEMENTS.has(name) && context.html.allowed.has(name);
}

/** True for a line that starts a block other than a paragraph; `---` stays paragraph text, as before. */
function interrupts(context: RenderContext, lines: readonly string[], i: number): boolean {
  const line = lines[i] as string;
  const item = ITEM.exec(line);
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    tableAt(lines, i) ||
    QUOTE.test(line) ||
    (RULE.test(line) && !line.trim().startsWith('-')) ||
    (item !== null && (item[4] as string).trim() !== '') ||
    htmlBlockAt(context, line)
  );
}

/** Lines of a paragraph, trimmed; a line ending in two spaces or a backslash breaks before the next one. */
function paragraph(context: RenderContext, lines: readonly string[], start: number): { text: string; next: number } {
  let i = start;
  while (i < lines.length && (lines[i] as string).trim() !== '' && (i === start || !interrupts(context, lines, i))) i += 1;
  const raw = lines.slice(start, i);
  const text = raw.map((line, index) =>
    index < raw.length - 1 && TRAILING_BREAK.test(line) ? line.trim().replace(/\\$/, '').trimEnd() + HARD_BREAK : line.trim(),
  );
  return { text: text.join('\n'), next: i };
}

/** Block Markdown to HTML. `tight` renders paragraphs without `<p>`, as in the items of a tight list. */
export function blocks(lines: readonly string[], context: RenderContext, depth = 0, tight = false): string {
  const out: string[] = [];
  const startsBlock = (line: string): boolean => interrupts(context, [line], 0);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    const headingMatch = HEADING.exec(line);
    if (line.trim() === '') i += 1;
    else if (FENCE.test(line)) {
      const code = fencedCode(lines, i);
      out.push(code.html);
      i = code.next;
    } else if (headingMatch !== null) {
      out.push(heading(context, (headingMatch[1] as string).length, headingMatch[2] ?? ''));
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
    } else if (ITEM.test(line)) {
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
      const html = inline(context, parsed.text);
      out.push(tight ? html : `<p>${html}</p>`);
      i = parsed.next;
    }
  }
  return out.join('\n');
}
