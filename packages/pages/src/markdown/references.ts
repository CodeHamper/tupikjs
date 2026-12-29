import { closes, matchFence } from './code.js';

/** `[label]: url "title"` on its own line. */
const DEFINITION = /^ {0,3}\[([^\]^][^\]]{0,998})\]:[ \t]*(?:<([^<>\s]*)>|(\S+))(?:[ \t]+(?:"([^"]*)"|'([^']*)'|\(([^()]*)\)))?[ \t]*$/;

export interface Reference {
  readonly url: string;
  readonly title: string | undefined;
}

/** Labels match without regard to case or runs of spaces, as in CommonMark. */
export function referenceKey(label: string): string {
  return label.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Link reference definitions taken out of the text (outside code fences and never in the middle of a paragraph),
 * with the lines that remain. The first definition of a label wins.
 */
export function extractReferences(lines: readonly string[]): { lines: string[]; references: Map<string, Reference> } {
  const kept: string[] = [];
  const references = new Map<string, Reference>();
  let fence: string | undefined;
  let paragraph = false;
  for (const line of lines) {
    const open = matchFence(line);
    if (fence !== undefined) {
      if (closes(fence, line)) fence = undefined;
      kept.push(line);
      continue;
    }
    if (open !== null) fence = open.fence;
    const definition = fence === undefined && !paragraph ? DEFINITION.exec(line) : null;
    if (definition === null) {
      kept.push(line);
      paragraph = fence === undefined && line.trim() !== '';
      continue;
    }
    const key = referenceKey(definition[1] as string);
    const title = definition[4] ?? definition[5] ?? definition[6];
    if (key !== '' && !references.has(key)) references.set(key, { url: definition[2] ?? (definition[3] as string), title });
  }
  return { lines: kept, references };
}
