import { isLineTerminator, isWhitespace } from './chars.js';
import type { RenderContext } from './context.js';
import { inline } from './inline.js';

/**
 * A pipe is required so a bare `---` line stays a paragraph; one hyphen per cell is enough, as in GFM. A cell is
 * `:?-+:?`, separated by `|` and whitespace (`\s`), with optional leading and trailing pipes. Scanned by hand so
 * runs of whitespace and failed cells stay linear; the leading lookahead still requires a `|` before the first line
 * terminator, as before.
 */
function isTableDelimiter(line: string): boolean {
  const length = line.length;
  let pipeBeforeTerminator = false;
  for (let i = 0; i < length; i += 1) {
    const code = line.charCodeAt(i);
    if (code === 0x7c) {
      pipeBeforeTerminator = true;
      break;
    }
    if (isLineTerminator(code)) break;
  }
  if (!pipeBeforeTerminator) return false;
  let i = 0;
  const skipWhitespace = (): void => {
    while (i < length && isWhitespace(line.charCodeAt(i))) i += 1;
  };
  const cell = (): boolean => {
    if (i < length && line.charCodeAt(i) === 0x3a) i += 1;
    const hyphens = i;
    while (i < length && line.charCodeAt(i) === 0x2d) i += 1;
    if (i === hyphens) return false;
    if (i < length && line.charCodeAt(i) === 0x3a) i += 1;
    return true;
  };
  skipWhitespace();
  if (i < length && line.charCodeAt(i) === 0x7c) {
    i += 1;
    skipWhitespace();
  }
  if (!cell()) return false;
  skipWhitespace();
  while (i < length && line.charCodeAt(i) === 0x7c) {
    i += 1;
    skipWhitespace();
    if (i === length) return true;
    if (!cell()) return false;
    skipWhitespace();
  }
  return i === length;
}

/** `| a | b |` and `a | b` both become `['a', 'b']`; `\|` is a pipe inside a cell, as in GFM. */
function cells(line: string): string[] {
  let value = line.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|') && !value.endsWith('\\|')) value = value.slice(0, -1);
  return value.split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll('\\|', '|'));
}

/** A line pair that starts a table: the header has a pipe, the next line is its alignment row and both have the same number of cells. */
export function tableAt(lines: readonly string[], index: number): boolean {
  const line = lines[index];
  const next = lines[index + 1];
  return line !== undefined && next !== undefined && line.includes('|') && isTableDelimiter(next) && cells(line).length === cells(next).length;
}

function alignment(cell: string): 'left' | 'center' | 'right' | undefined {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  return left ? 'left' : undefined;
}

export function table(context: RenderContext, lines: readonly string[], start: number): { html: string; next: number } {
  const aligns = cells(lines[start + 1] as string).map(alignment);
  const row = (values: string[], tag: 'th' | 'td'): string =>
    '<tr>' +
    aligns.map((align, index) => `<${tag}${align === undefined ? '' : ` align="${align}"`}>${inline(context, values[index] ?? '')}</${tag}>`).join('') +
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
