import { escapeHtml } from '../render.js';
import type { RenderContext } from './context.js';
import { closes, matchFence } from './code.js';

const DEFINITION = /^ {0,3}\[\^([^\]\s]{1,100})\]:[ \t]?(.*)$/;

/** Footnote definitions taken out of the text (outside code fences), with the lines that remain. */
export function extractFootnotes(lines: readonly string[]): { lines: string[]; footnotes: Map<string, string[]> } {
  const kept: string[] = [];
  const footnotes = new Map<string, string[]>();
  let fence: string | undefined;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string;
    const open = matchFence(line);
    if (fence !== undefined) {
      if (closes(fence, line)) fence = undefined;
      kept.push(line);
      continue;
    }
    if (open !== null) fence = open.fence;
    const definition = fence === undefined ? DEFINITION.exec(line) : null;
    if (definition === null) {
      kept.push(line);
      continue;
    }
    const body = [definition[2] as string];
    // Indented lines (and blank lines followed by one) belong to the note.
    while (i + 1 < lines.length && (/^ {4}|^\t/.test(lines[i + 1] as string) || ((lines[i + 1] as string).trim() === '' && /^ {4}|^\t/.test(lines[i + 2] ?? '')))) {
      i += 1;
      body.push((lines[i] as string).replace(/^ {4}|^\t/, ''));
    }
    if (!footnotes.has(definition[1] as string)) footnotes.set(definition[1] as string, body);
  }
  return { lines: kept, footnotes };
}

/** The notes that were referenced, in order of first reference, each with links back to its references. */
export function footnoteSection(context: RenderContext, render: (lines: readonly string[]) => string): string {
  const items: string[] = [];
  // A note may reference a later one: the loop picks up labels added while rendering.
  const labels = context.referenced.keys();
  for (let next = labels.next(); !next.done; next = labels.next()) {
    const label = next.value;
    const html = render(context.footnotes.get(label) ?? []);
    const { count, number } = context.referenced.get(label) as { count: number; number: number };
    const back = Array.from({ length: count }, (_, n) => {
      const id = `fnref-${escapeHtml(label)}${n === 0 ? '' : `-${n + 1}`}`;
      return `<a href="#${id}" data-footnote-backref aria-label="Back to reference ${number}">↩</a>`;
    }).join(' ');
    const body = html.endsWith('</p>') ? `${html.slice(0, -4)} ${back}</p>` : `${html} ${back}`;
    items.push(`<li id="fn-${escapeHtml(label)}">${body}</li>`);
  }
  return items.length === 0 ? '' : `<section class="footnotes" data-footnotes>\n<ol>\n${items.join('\n')}\n</ol>\n</section>`;
}
