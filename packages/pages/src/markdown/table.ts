import type { RenderContext } from './context.js';
import { inline } from './inline.js';

// A pipe is required so a bare `---` line stays a paragraph; one hyphen per cell is enough, as in GFM.
const TABLE_DELIMITER = /^(?=.*\|)\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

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
  return line !== undefined && next !== undefined && line.includes('|') && TABLE_DELIMITER.test(next) && cells(line).length === cells(next).length;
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
