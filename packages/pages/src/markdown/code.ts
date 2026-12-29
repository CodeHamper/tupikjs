import { canHighlight, highlight } from '../highlight.js';
import { escapeHtml } from '../render.js';
import { isLineTerminator, isSpaceTab, isWhitespace } from './chars.js';

export interface FenceOpen {
  /** Number of ASCII spaces before the fence (0 to 3). */
  readonly indent: number;
  /** The opening run of backticks or tildes. */
  readonly fence: string;
  /** The info-string word when it is not a title (`lang` or `title=...` style). */
  readonly word: string;
  /** What follows the word and its trailing spaces/tabs. */
  readonly rest: string;
}

/**
 * An opening fence: 3+ backticks or tildes, then the language and the rest of the info string. Scanned by hand so
 * whitespace and an unmatchable line terminator cannot make the engine backtrack over the whole line.
 */
export function matchFence(line: string): FenceOpen | null {
  const length = line.length;
  let i = 0;
  while (i < 3 && i < length && line.charCodeAt(i) === 0x20) i += 1;
  const indent = i;
  const fenceCode = line.charCodeAt(i);
  if (fenceCode !== 0x60 && fenceCode !== 0x7e) return null;
  while (i < length && line.charCodeAt(i) === fenceCode) i += 1;
  if (i - indent < 3) return null;
  const fence = line.slice(indent, i);
  while (i < length && isSpaceTab(line.charCodeAt(i))) i += 1;
  const wordStart = i;
  while (i < length) {
    const code = line.charCodeAt(i);
    if (code === 0x60 || isWhitespace(code)) break;
    i += 1;
  }
  const word = line.slice(wordStart, i);
  while (i < length && isSpaceTab(line.charCodeAt(i))) i += 1;
  for (let j = i; j < length; j += 1) if (isLineTerminator(line.charCodeAt(j))) return null;
  return { indent, fence, word, rest: line.slice(i) };
}

/** True for a line that opens a fenced code block. */
export function isFence(line: string): boolean {
  return matchFence(line) !== null;
}

const LANGUAGE = /^[\w+#.-]{1,40}$/;
const TITLE = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)'|(\S+))/;

/** True for a closing fence of `open` (same character, at least as long). */
export function closes(open: string, line: string): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
  return match !== null && (match[1] as string)[0] === open[0] && (match[1] as string).length >= open.length;
}

/**
 * A fenced code block from `start`. ` ```rust title="main.rs" ` gives `<pre data-language="rust" data-title="main.rs">`
 * around `<code class="language-rust">`; an unclosed fence runs to the end, as in CommonMark. With `colored`, a
 * language `highlight` knows gets its tokens and `data-language` on `<pre>`.
 */
export function fencedCode(lines: readonly string[], start: number, colored = false): { html: string; next: number } {
  const open = matchFence(lines[start] as string) as FenceOpen;
  const indent = open.indent;
  const fence = open.fence;
  // ` ```title="a.ts" ` has no language: the first word is part of the meta when it holds `=`.
  const word = open.word;
  const language = !word.includes('=') && LANGUAGE.test(word) ? word : '';
  const titleMatch = TITLE.exec(word.includes('=') ? `${word} ${open.rest}` : open.rest);
  const title = titleMatch === null ? undefined : (titleMatch[1] ?? titleMatch[2] ?? titleMatch[3]);
  const code: string[] = [];
  let i = start + 1;
  for (; i < lines.length && !closes(fence, lines[i] as string); i += 1) {
    const line = lines[i] as string;
    code.push(line.slice(Math.min(indent, line.length - line.trimStart().length)));
  }
  const tokens = colored && language !== '' && canHighlight(language);
  const languageAttribute = language !== '' && (tokens || title !== undefined) ? ` data-language="${escapeHtml(language)}"` : '';
  const titleAttribute = title === undefined ? '' : ` data-title="${escapeHtml(title)}"`;
  const lang = language === '' ? '' : ` class="language-${escapeHtml(language)}"`;
  const body = tokens ? highlight(code.join('\n'), language) : escapeHtml(code.join('\n'));
  return { html: `<pre${languageAttribute}${titleAttribute}><code${lang}>${body}</code></pre>`, next: i + 1 };
}
