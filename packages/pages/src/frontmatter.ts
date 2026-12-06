/** Value a frontmatter field can hold: the small YAML subset the content collections accept. */
export type FrontmatterValue = string | number | boolean | null | readonly FrontmatterValue[];

export interface ParsedDocument {
  readonly data: Record<string, FrontmatterValue>;
  readonly body: string;
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const KEY = /^([A-Za-z_][\w-]*):(?:\s+(.*))?$/;
const ITEM = /^\s*-(?:\s+(.*))?$/;
const UNSUPPORTED = /^[{|>&*!%@`]/;

function fail(file: string, line: number, message: string): never {
  throw new Error(`${file}:${line}: ${message}`);
}

function quoted(raw: string, file: string, line: number): string {
  const quote = raw[0];
  let out = '';
  for (let i = 1; i < raw.length; i += 1) {
    const char = raw[i];
    if (char === quote) {
      if (quote === "'" && raw[i + 1] === "'") {
        out += "'";
        i += 1;
        continue;
      }
      if (i !== raw.length - 1) fail(file, line, `unexpected text after the closing quote in ${raw}`);
      return out;
    }
    if (quote === '"' && char === '\\') {
      const next = raw[i + 1];
      const escapes: Record<string, string> = { n: '\n', t: '\t', '"': '"', '\\': '\\' };
      if (next === undefined || escapes[next] === undefined) fail(file, line, `unsupported escape in ${raw}`);
      out += escapes[next];
      i += 1;
      continue;
    }
    out += char;
  }
  return fail(file, line, `unterminated string ${raw}`);
}

/** Splits the inside of `[a, "b, c"]` on commas outside quotes. */
function splitItems(inner: string, file: string, line: number): string[] {
  const items: string[] = [];
  let current = '';
  let quote: string | undefined;
  for (let i = 0; i < inner.length; i += 1) {
    const char = inner[i] as string;
    if (quote !== undefined) {
      current += char;
      if (char === '\\' && quote === '"') {
        current += inner[i + 1] ?? '';
        i += 1;
      } else if (char === quote) quote = undefined;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === ',') {
      items.push(current);
      current = '';
    } else if (char === '[') {
      fail(file, line, 'nested arrays are not supported');
    } else current += char;
  }
  if (quote !== undefined) fail(file, line, 'unterminated string in array');
  if (current.trim() !== '' || items.length > 0) items.push(current);
  return items;
}

function scalar(text: string, file: string, line: number): FrontmatterValue {
  const raw = text.trim();
  if (raw === '') return null;
  if (raw[0] === '"' || raw[0] === "'") return quoted(raw, file, line);
  if (raw[0] === '[') {
    if (!raw.endsWith(']')) fail(file, line, `unterminated array ${raw}`);
    return splitItems(raw.slice(1, -1), file, line).map((item) => {
      if (item.trim() === '') fail(file, line, 'empty array item');
      return scalar(item, file, line);
    });
  }
  if (UNSUPPORTED.test(raw)) fail(file, line, `unsupported YAML syntax: ${raw}`);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw === 'null' || raw === '~') return null;
  if (NUMBER.test(raw)) return Number(raw);
  return raw;
}

function parseBlock(lines: readonly string[], file: string, offset: number): Record<string, FrontmatterValue> {
  const data: Record<string, FrontmatterValue> = {};
  for (let i = 0; i < lines.length; i += 1) {
    const text = (lines[i] as string).trimEnd();
    const line = offset + i;
    if (text.trim() === '' || text.trimStart().startsWith('#')) continue;
    if (/^\s/.test(text)) fail(file, line, 'nested or indented values are not supported');
    const match = KEY.exec(text);
    if (match === null) fail(file, line, `expected "key: value", got "${text}"`);
    const key = match[1] as string;
    if (Object.hasOwn(data, key)) fail(file, line, `duplicate key "${key}"`);
    if (key === '__proto__') fail(file, line, 'key "__proto__" is not allowed');
    const rest = match[2] ?? '';
    if (rest.trim() !== '') {
      data[key] = scalar(rest, file, line);
      continue;
    }
    const list: FrontmatterValue[] = [];
    while (i + 1 < lines.length) {
      const next = ITEM.exec((lines[i + 1] as string).trimEnd());
      if (next === null) break;
      i += 1;
      if ((next[1] ?? '').trim() === '') fail(file, offset + i, 'empty list item');
      list.push(scalar(next[1] as string, file, offset + i));
    }
    data[key] = list.length > 0 ? list : null;
  }
  return data;
}

/**
 * Splits a Markdown file into its `---` frontmatter and body. The frontmatter is a strict YAML subset: strings (plain
 * or quoted), numbers, booleans, `null`, inline arrays and `- item` lists; anything else throws with file and line.
 */
export function parseDocument(source: string, file: string): ParsedDocument {
  const lines = source.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  if (lines[0]?.trimEnd() !== '---') return { data: {}, body: lines.join('\n') };
  const end = lines.findIndex((line, index) => index > 0 && line.trimEnd() === '---');
  if (end === -1) return fail(file, 1, 'the frontmatter block is not closed with "---"');
  return { data: parseBlock(lines.slice(1, end), file, 2), body: lines.slice(end + 1).join('\n') };
}
