import { isLineTerminator } from './chars.js';
import type { RenderContext } from './context.js';
import { MAX_DEPTH } from './context.js';
import { inline } from './inline.js';

export interface ListItemMarker {
  /** Number of ASCII spaces before the marker (0 to 3). */
  readonly indent: number;
  /** `-`, `*`, `+`, or digits with their `.` or `)`. */
  readonly marker: string;
  /** Number of spaces after the marker, or 0 when the line ends at the marker. */
  readonly spaces: number;
  /** The rest of the line after those spaces. */
  readonly content: string;
}

/**
 * A list item marker: up to 3 spaces, `-`, `*`, `+` or `1.` / `1)`, then spaces (or the end of the line). Scanned
 * by hand so runs of spaces and a line terminator cannot backtrack quadratically.
 */
export function matchItem(line: string): ListItemMarker | null {
  const length = line.length;
  let i = 0;
  while (i < 3 && i < length && line.charCodeAt(i) === 0x20) i += 1;
  const indent = i;
  if (i >= length) return null;
  let marker: string;
  const code = line.charCodeAt(i);
  if (code === 0x2d || code === 0x2a || code === 0x2b) {
    marker = line[i] as string;
    i += 1;
  } else if (code >= 0x30 && code <= 0x39) {
    const digitsStart = i;
    while (i < length) {
      const digit = line.charCodeAt(i);
      if (digit < 0x30 || digit > 0x39) break;
      i += 1;
    }
    if (i - digitsStart > 9) return null;
    const suffix = line.charCodeAt(i);
    if (suffix !== 0x2e && suffix !== 0x29) return null;
    i += 1;
    marker = line.slice(digitsStart, i);
  } else {
    return null;
  }
  if (i === length) return { indent, marker, spaces: 0, content: '' };
  if (line.charCodeAt(i) !== 0x20) return null;
  const spacesStart = i;
  while (i < length && line.charCodeAt(i) === 0x20) i += 1;
  for (let j = i; j < length; j += 1) if (isLineTerminator(line.charCodeAt(j))) return null;
  return { indent, marker, spaces: i - spacesStart, content: line.slice(i) };
}

const TASK = /^\[([ xX])\][ \t]+/;

/** What renders the blocks of an item; passed in so lists and blocks do not import each other. */
export type BlockRenderer = (lines: readonly string[], context: RenderContext, depth: number, tight: boolean) => string;
/** True for a line that starts a block other than a paragraph (it ends a lazy continuation). */
export type BlockStart = (line: string) => boolean;

interface Item {
  readonly lines: string[];
}

/** Bullets (`-`, `*`, `+`) make one list and numbers (`1.`, `2)`) another: mixing markers does not split a list. */
function kindOf(marker: string): string {
  return /\d/.test(marker) ? 'ordered' : 'bullet';
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

/** The list starting at `start`: its items (content dedented to the item's column), where it ends and whether it is loose. */
function collect(lines: readonly string[], start: number, startsBlock: BlockStart): { items: Item[]; next: number; loose: boolean; marker: string } {
  const first = matchItem(lines[start] as string) as ListItemMarker;
  const kind = kindOf(first.marker);
  const items: Item[] = [];
  let offset = 0;
  let blankBefore = false;
  let loose = false;
  let i = start;
  for (; i < lines.length; i += 1) {
    const line = lines[i] as string;
    const marker = matchItem(line);
    if (line.trim() === '') {
      blankBefore = true;
      items.at(-1)?.lines.push('');
      continue;
    }
    if (marker !== null && kindOf(marker.marker) === kind && (items.length === 0 || indentOf(line) < offset)) {
      if (blankBefore && items.length > 0) loose = true;
      const spaces = marker.spaces;
      offset = marker.indent + marker.marker.length + (spaces > 4 || spaces === 0 ? 1 : spaces);
      items.push({ lines: [marker.content] });
    } else if (indentOf(line) >= offset) {
      if (blankBefore && (items.at(-1)?.lines.some((itemLine) => itemLine.trim() !== '') ?? false)) loose = true;
      items.at(-1)?.lines.push(line.slice(offset));
    } else if (!blankBefore && !startsBlock(line) && marker === null) {
      items.at(-1)?.lines.push(line.trim());
    } else break;
    blankBefore = false;
  }
  for (const item of items) while (item.lines.at(-1)?.trim() === '') item.lines.pop();
  return { items, next: i, loose, marker: first.marker };
}

/** A bullet or ordered list, items nested to any depth up to the shared limit; `[ ]` / `[x]` make task items. */
export function list(context: RenderContext, lines: readonly string[], start: number, depth: number, render: BlockRenderer, startsBlock: BlockStart): { html: string; next: number } {
  const { items, next, loose, marker } = collect(lines, start, startsBlock);
  const ordered = /\d/.test(marker);
  const first = ordered ? Number.parseInt(marker, 10) : 1;
  const open = ordered ? `<ol${first === 1 ? '' : ` start="${first}"`}>` : '<ul>';
  const body = items.map((item) => {
    const task = TASK.exec(item.lines[0] ?? '');
    const content = task === null ? item.lines : [(item.lines[0] as string).slice(task[0].length), ...item.lines.slice(1)];
    const html = depth < MAX_DEPTH ? render(content, context, depth + 1, !loose) : inline(context, content.map((line) => line.trim()).join('\n'));
    if (task === null) return `<li>${html}</li>`;
    const box = `<input type="checkbox" disabled${task[1] === ' ' ? '' : ' checked'}> `;
    return `<li class="task-list-item">${html.startsWith('<p>') ? `<p>${box}${html.slice(3)}` : box + html}</li>`;
  });
  return { html: `${open}${body.join('')}${ordered ? '</ol>' : '</ul>'}`, next };
}
