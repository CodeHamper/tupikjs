import type { RenderContext } from './context.js';
import { MAX_DEPTH } from './context.js';
import { inline } from './inline.js';

/** A list item marker: up to 3 spaces, `-`, `*`, `+` or `1.` / `1)`, then spaces (or the end of the line). */
export const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])( +|$)(.*)$/;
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
  const first = ITEM.exec(lines[start] as string) as RegExpExecArray;
  const kind = kindOf(first[2] as string);
  const items: Item[] = [];
  let offset = 0;
  let blankBefore = false;
  let loose = false;
  let i = start;
  for (; i < lines.length; i += 1) {
    const line = lines[i] as string;
    const marker = ITEM.exec(line);
    if (line.trim() === '') {
      blankBefore = true;
      items.at(-1)?.lines.push('');
      continue;
    }
    if (marker !== null && kindOf(marker[2] as string) === kind && (items.length === 0 || indentOf(line) < offset)) {
      if (blankBefore && items.length > 0) loose = true;
      const spaces = (marker[3] as string).length;
      offset = (marker[1] as string).length + (marker[2] as string).length + (spaces > 4 || spaces === 0 ? 1 : spaces);
      items.push({ lines: [marker[4] as string] });
    } else if (indentOf(line) >= offset) {
      if (blankBefore && (items.at(-1)?.lines.some((itemLine) => itemLine.trim() !== '') ?? false)) loose = true;
      items.at(-1)?.lines.push(line.slice(offset));
    } else if (!blankBefore && !startsBlock(line) && marker === null) {
      items.at(-1)?.lines.push(line.trim());
    } else break;
    blankBefore = false;
  }
  for (const item of items) while (item.lines.at(-1)?.trim() === '') item.lines.pop();
  return { items, next: i, loose, marker: first[2] as string };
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
