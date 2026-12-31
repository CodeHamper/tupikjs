import { escapeHtml } from './render.js';
import { LANGUAGES, type Language, type TokenKind } from './highlight/languages.js';

export type { TokenKind } from './highlight/languages.js';

const ALIASES: Readonly<Record<string, string>> = {
  rs: 'rust',
  typescript: 'ts', tsx: 'ts', js: 'ts', javascript: 'ts', jsx: 'ts', mjs: 'ts', cjs: 'ts', mts: 'ts', cts: 'ts',
  sh: 'bash', shell: 'bash', shellscript: 'bash', zsh: 'bash', console: 'bash',
  yml: 'yaml', jsonc: 'json', json5: 'json', xml: 'html', svg: 'html', py: 'python', golang: 'go',
};

/** Language names and aliases `highlight` understands, such as `rust`, `ts`, `bash`, `toml` and `json`. */
export const HIGHLIGHT_LANGUAGES: readonly string[] = [...Object.keys(LANGUAGES), ...Object.keys(ALIASES)].sort();

const IDENTIFIER = /[A-Za-z_$][\w$]*/;
const compiled = new Map<string, RegExp>();

function definition(language: string): Language | undefined {
  const name = language.toLowerCase();
  return LANGUAGES[ALIASES[name] ?? name];
}

/**
 * One regex per language: its rules in order, then identifiers. Every rule matches at least one character and
 * always succeeds once it starts (an unclosed string or comment runs to the end of its line or of the code), so
 * the scan is linear in the input.
 */
function scanner(name: string, language: Language): RegExp {
  let pattern = compiled.get(name);
  if (pattern === undefined) {
    const sources = [...language.rules.map(([, source]) => `(${source})`), `(${(language.identifier ?? IDENTIFIER).source})`];
    pattern = new RegExp(sources.join('|'), language.caseInsensitive === true ? 'gmi' : 'gm');
    compiled.set(name, pattern);
  }
  pattern.lastIndex = 0;
  return pattern;
}

/** The characters `\s` matches in a JavaScript regex: ASCII spaces, line ends and the Unicode space separators. */
function isSpace(code: number): boolean {
  if (code <= 0x20) return code === 0x20 || (code >= 0x09 && code <= 0x0d);
  if (code < 0xa0) return false;
  return code === 0xa0 || code === 0x1680 || (code >= 0x2000 && code <= 0x200a) || code === 0x2028 || code === 0x2029 ||
    code === 0x202f || code === 0x205f || code === 0x3000 || code === 0xfeff;
}

/** True when `(` comes after `end`, past any whitespace: a call. One pass, no backtracking. */
function callFollows(code: string, end: number): boolean {
  let at = end;
  while (at < code.length && isSpace(code.charCodeAt(at))) at++;
  return code.charCodeAt(at) === 0x28;
}

function identifierKind(language: Language, word: string, code: string, end: number): TokenKind | undefined {
  const key = language.caseInsensitive === true ? word.toLowerCase() : word;
  if (language.keywords.has(key)) return 'keyword';
  if (language.constants?.has(key) === true) return 'constant';
  if (language.types?.has(key) === true) return 'type';
  if (language.macros === true && code[end] === '!' && code[end + 1] !== '=') return 'macro';
  if (language.calls !== false && callFollows(code, end)) return 'function';
  if (language.capitalizedTypes === true && /^[A-Z]/.test(word)) return 'type';
  return undefined;
}

/** True when `highlight` knows `language` (a name or an alias). */
export function canHighlight(language: string): boolean {
  return definition(language) !== undefined;
}

/**
 * Code to escaped HTML with `<span class="tok-KIND">` around keywords, strings, numbers, comments, types, function
 * names, constants, macros and attributes. An unknown language gives the code escaped, with no spans. No
 * dependency and no grammar files: a small lexer per language, made for docs, blogs and courses.
 */
export function highlight(code: string, language: string): string {
  const lang = definition(language);
  if (lang === undefined) return escapeHtml(code);
  const name = ALIASES[language.toLowerCase()] ?? language.toLowerCase();
  let html = '';
  let last = 0;
  for (const match of code.matchAll(scanner(name, lang))) {
    const group = match.findIndex((value, index) => index > 0 && value !== undefined);
    const end = match.index + match[0].length;
    const kind = group <= lang.rules.length ? lang.rules[group - 1]?.[0] : identifierKind(lang, match[0], code, end);
    if (kind === undefined) continue;
    html += `${escapeHtml(code.slice(last, match.index))}<span class="tok-${kind}">${escapeHtml(match[0])}</span>`;
    last = end;
  }
  return html + escapeHtml(code.slice(last));
}
