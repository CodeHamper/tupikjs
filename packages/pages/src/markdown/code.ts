import { escapeHtml } from '../render.js';

/** An opening fence: 3+ backticks or tildes, then the language and the rest of the info string. */
export const FENCE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[ \t]*(.*)$/;
const LANGUAGE = /^[\w+#.-]{1,40}$/;
const TITLE = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)'|(\S+))/;

/** True for a closing fence of `open` (same character, at least as long). */
export function closes(open: string, line: string): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
  return match !== null && (match[1] as string)[0] === open[0] && (match[1] as string).length >= open.length;
}

/**
 * A fenced code block from `start`. ` ```rust title="main.rs" ` gives `<pre data-language="rust" data-title="main.rs">`
 * around `<code class="language-rust">`; an unclosed fence runs to the end, as in CommonMark.
 */
export function fencedCode(lines: readonly string[], start: number): { html: string; next: number } {
  const open = FENCE.exec(lines[start] as string) as RegExpExecArray;
  const indent = (open[1] as string).length;
  const fence = open[2] as string;
  // ` ```title="a.ts" ` has no language: the first word is part of the meta when it holds `=`.
  const word = open[3] as string;
  const language = !word.includes('=') && LANGUAGE.test(word) ? word : '';
  const titleMatch = TITLE.exec(word.includes('=') ? `${word} ${open[4] as string}` : (open[4] as string));
  const title = titleMatch === null ? undefined : (titleMatch[1] ?? titleMatch[2] ?? titleMatch[3]);
  const code: string[] = [];
  let i = start + 1;
  for (; i < lines.length && !closes(fence, lines[i] as string); i += 1) {
    const line = lines[i] as string;
    code.push(line.slice(Math.min(indent, line.length - line.trimStart().length)));
  }
  const pre = title === undefined ? '<pre>' : `<pre${language === '' ? '' : ` data-language="${escapeHtml(language)}"`} data-title="${escapeHtml(title)}">`;
  const lang = language === '' ? '' : ` class="language-${escapeHtml(language)}"`;
  return { html: `${pre}<code${lang}>${escapeHtml(code.join('\n'))}</code></pre>`, next: i + 1 };
}
