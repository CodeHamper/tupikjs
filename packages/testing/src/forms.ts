import type { FormFields, FormRejection, ExpectFormErrorsOptions, ExpectRedirectOptions, InjectResponse, SubmitFormOptions } from './types.js';

/** The names a page can give an action: the ones that need no escaping in `?action=<name>`. */
const ACTION_NAME = /^[A-Za-z0-9_-]+$/;

const FORM_ACCEPT = 'text/html,application/xhtml+xml';

type FieldValue = string | number | boolean | Blob;

/** The pairs a browser would post for `fields`: a checked box is `on`, an unchecked one and an empty value are left out. */
function pairsOf(fields: FormFields): [string, string | Blob][] {
  const pairs: [string, string | Blob][] = [];
  const add = (name: string, value: FieldValue | null | undefined): void => {
    if (value === undefined || value === null || value === false) return;
    pairs.push([name, value === true ? 'on' : value instanceof Blob ? value : String(value)]);
  };
  for (const [name, value] of Object.entries(fields)) {
    // `Array.isArray` does not narrow a readonly array out of the union, so the list is told apart here.
    if (Array.isArray(value)) for (const item of value as readonly FieldValue[]) add(name, item);
    else add(name, value as FieldValue | null | undefined);
  }
  return pairs;
}

/** The body of the post: urlencoded, or multipart when asked for or when a field is a file. */
function formBody(fields: FormFields | FormData | URLSearchParams, multipart: boolean): FormData | URLSearchParams {
  if (fields instanceof FormData || fields instanceof URLSearchParams) return fields;
  const pairs = pairsOf(fields);
  if (!multipart && pairs.every(([, value]) => typeof value === 'string')) {
    const body = new URLSearchParams();
    for (const [name, value] of pairs) body.append(name, value as string);
    return body;
  }
  const body = new FormData();
  for (const [name, value] of pairs) body.append(name, value);
  return body;
}

/** The `inject` options of one form post; see `TestApp.submitForm`. */
export function formRequest(
  baseUrl: string,
  path: string,
  fields: FormFields | FormData | URLSearchParams,
  options: SubmitFormOptions,
): { readonly method: 'POST'; readonly path: string; readonly body: FormData | URLSearchParams; readonly headers: Headers } & Omit<SubmitFormOptions, 'action' | 'multipart' | 'headers'> {
  const { action, multipart, headers: given, query, ...rest } = options;
  if (action !== undefined && !ACTION_NAME.test(action)) {
    throw new Error('submitForm: ' + JSON.stringify(action) + ' is not an action name; use letters, digits, _ and -');
  }
  // What a browser sends with a form of the site; a header of the caller wins.
  const headers = new Headers({ accept: FORM_ACCEPT, origin: new URL(baseUrl).origin });
  new Headers(given).forEach((value, name) => headers.set(name, value));
  const merged = action === undefined ? query : { ...query, action };
  return { ...rest, method: 'POST', path, body: formBody(fields, multipart === true), headers, ...(merged === undefined ? {} : { query: merged }) };
}

const textOf = async (response: Response | InjectResponse): Promise<string> => (typeof response.text === 'string' ? response.text : await response.text());

const mediaTypeOf = (response: Response | InjectResponse): string => (response.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';

function truncate(text: string): string {
  return text.length > 300 ? text.slice(0, 300) + '...' : text;
}

/**
 * Asserts a redirect and returns its `location`. The status is 303 unless `status` says otherwise: 303 is what a
 * handled form post answers (post, redirect, get). `location` is compared as written; a string also matches an
 * absolute location by its path, query and fragment.
 */
export function expectRedirect(response: Response | InjectResponse, expected: ExpectRedirectOptions = {}): string {
  const status = expected.status ?? 303;
  const location = response.headers.get('location');
  if (response.status !== status) {
    const type = response.headers.get('content-type');
    const detail = location !== null ? 'location: ' + location : type !== null ? type : 'no location';
    throw new Error('Expected a ' + status + ' redirect, got ' + response.status + ' (' + detail + ')');
  }
  if (location === null) throw new Error('Expected a ' + status + ' redirect with a location header, got none');
  const wanted = expected.location;
  if (wanted === undefined) return location;
  if (typeof wanted === 'string' ? wanted !== location && wanted !== pathOf(location) : !wanted.test(location)) {
    throw new Error('Expected a redirect to ' + String(wanted) + ', got ' + location);
  }
  return location;
}

/** Path, query and fragment of an absolute URL; anything else as it is. */
function pathOf(location: string): string {
  if (!/^https?:\/\//i.test(location)) return location;
  const url = new URL(location);
  return url.pathname + url.search + url.hash;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(value: string): string {
  return value.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) return NAMED_ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hex ?? '', 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** Each `open`, what follows and the first `close` after it, as one space; an `open` never closed stays as it is. */
function replaceSpans(text: string, open: string, close: string): string {
  let out = '';
  let from = 0;
  for (let start = text.indexOf(open); start !== -1; start = text.indexOf(open, from)) {
    const end = text.indexOf(close, start + open.length);
    // No close after this open means none after a later one either.
    if (end === -1) break;
    out += text.slice(from, start) + ' ';
    from = end + close.length;
  }
  return out + text.slice(from);
}

const RAW_TEXT = ['script', 'style', 'template'] as const;
type RawText = (typeof RAW_TEXT)[number];

/** The characters `\s` matches in a JavaScript regex: ASCII spaces, line ends and the Unicode space separators. */
function isSpace(code: number): boolean {
  if (code <= 0x20) return code === 0x20 || (code >= 0x09 && code <= 0x0d);
  if (code < 0xa0) return false;
  return code === 0xa0 || code === 0x1680 || (code >= 0x2000 && code <= 0x200a) || code === 0x2028 || code === 0x2029 ||
    code === 0x202f || code === 0x205f || code === 0x3000 || code === 0xfeff;
}

/** An ASCII letter, digit or `_`: what `\w` matches without the `u` flag. */
function isWordChar(code: number): boolean {
  const lower = code | 0x20;
  return (lower >= 0x61 && lower <= 0x7a) || (code >= 0x30 && code <= 0x39) || code === 0x5f;
}

/** True when `text` holds `name` at `at`, ASCII letters in any case (`name` is lower case). */
function hasName(text: string, at: number, name: string): boolean {
  if (at + name.length > text.length) return false;
  for (let index = 0; index < name.length; index++) {
    if ((text.charCodeAt(at + index) | 0x20) !== name.charCodeAt(index)) return false;
  }
  return true;
}

/** The raw text element whose name follows `at` as a whole word, as in `<script>` and not `<scripts>`. */
function rawTextAt(text: string, at: number): RawText | undefined {
  for (const name of RAW_TEXT) {
    if (hasName(text, at, name) && !isWordChar(text.charCodeAt(at + name.length))) return name;
  }
  return undefined;
}

/** The index after the first `</name>` from `from` (any case, spaces allowed before `>`), or -1. */
function closingTagEnd(text: string, name: RawText, from: number): number {
  for (let start = text.indexOf('</', from); start !== -1; start = text.indexOf('</', start + 2)) {
    if (!hasName(text, start + 2, name)) continue;
    let at = start + 2 + name.length;
    while (at < text.length && isSpace(text.charCodeAt(at))) at++;
    if (text.charCodeAt(at) === 0x3e) return at + 1;
  }
  return -1;
}

/** Each `<script>`, `<style>` and `<template>` with its content up to its closing tag, as one space. */
function replaceRawText(text: string): string {
  // A name with no closing tag after some point has none after any later point: each is searched to the end once.
  const unclosed = new Set<RawText>();
  let out = '';
  let from = 0;
  let start = text.indexOf('<');
  while (start !== -1) {
    const name = rawTextAt(text, start + 1);
    if (name !== undefined && !unclosed.has(name)) {
      const end = closingTagEnd(text, name, start + 1 + name.length);
      if (end !== -1) {
        out += text.slice(from, start) + ' ';
        from = end;
        start = text.indexOf('<', from);
        continue;
      }
      unclosed.add(name);
    }
    start = text.indexOf('<', start + 1);
  }
  return out + text.slice(from);
}

/**
 * What a visitor reads on the page: no markup, no script or style text, entities decoded, spaces collapsed.
 * Comments go first, then script, style and template elements, then every tag up to its first `>`. Index scans,
 * each linear in the page.
 */
function visibleText(html: string): string {
  const text = replaceSpans(replaceRawText(replaceSpans(html, '<!--', '-->')), '<', '>');
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

function attributesOf(source: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, double, single, bare] of source.matchAll(ATTRIBUTE)) {
    if (name !== undefined && !found.has(name.toLowerCase())) found.set(name.toLowerCase(), decodeEntities(double ?? single ?? bare ?? ''));
  }
  return found;
}

/** The values the controls of a document hold, by field name: the `value` of an `<input>`, the text of a `<textarea>`. */
function echoedValues(html: string): Map<string, string[]> {
  const values = new Map<string, string[]>();
  const add = (name: string | undefined, value: string): void => {
    if (name === undefined) return;
    const list = values.get(name);
    if (list === undefined) values.set(name, [value]);
    else list.push(value);
  };
  for (const [, attributes] of html.matchAll(/<input\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const read = attributesOf(attributes ?? '');
    add(read.get('name'), read.get('value') ?? '');
  }
  for (const [, attributes, text] of html.matchAll(/<textarea\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/textarea\s*>/gi)) {
    add(attributesOf(attributes ?? '').get('name'), decodeEntities(text ?? ''));
  }
  return values;
}

type Wanted = string | RegExp;

const listOf = (wanted: Wanted | readonly Wanted[]): readonly Wanted[] => (typeof wanted === 'string' || wanted instanceof RegExp ? [wanted] : wanted);
const show = (wanted: Wanted): string => (typeof wanted === 'string' ? JSON.stringify(wanted) : String(wanted));

/** The `errors` of the JSON a rejected post answers when the page itself cannot be shown; undefined for any other JSON. */
function invalidFormErrors(text: string): Record<string, readonly string[]> | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined;
  const { code, errors } = parsed as { readonly code?: unknown; readonly errors?: unknown };
  if (code !== 'INVALID_FORM' || typeof errors !== 'object' || errors === null) return undefined;
  const out: Record<string, readonly string[]> = {};
  for (const [field, messages] of Object.entries(errors)) out[field] = Array.isArray(messages) ? messages.map(String) : [String(messages)];
  return out;
}

/**
 * Asserts a rejected form post: status 422 (or `status`) and the answer a Tupik page gives it. That answer is the
 * page rendered again, or the JSON `{ code: 'INVALID_FORM', errors }` when the form takes callers the page itself
 * would refuse.
 *
 * - `errors`: messages by field name. With the JSON, each one must be among the messages of that field. With the
 *   page, each one must be in the text a visitor reads: the page decides its own markup, so the field a message
 *   sits next to is not checked there.
 * - `values`: the submitted values the page must echo, by field name: the `value` of an `<input>` or the text of a
 *   `<textarea>` with that `name`. Only for the page.
 *
 * A string must match exactly (a message of the field) or be part of the page text; a `RegExp` is tested. Returns
 * the status, the text read and, for the JSON, the errors by field.
 */
export async function expectFormErrors(response: Response | InjectResponse, expected: ExpectFormErrorsOptions = {}): Promise<FormRejection> {
  const status = expected.status ?? 422;
  if (response.status !== status) {
    const location = response.headers.get('location');
    throw new Error('Expected the form to be rejected with ' + status + ', got ' + response.status + (location === null ? '' : ' (location: ' + location + ')'));
  }
  const type = mediaTypeOf(response);
  const body = await textOf(response);
  const wanted = Object.entries(expected.errors ?? {});

  if (type === 'application/json') {
    const errors = invalidFormErrors(body);
    if (errors === undefined) throw new Error('Expected the INVALID_FORM JSON, got: ' + truncate(body));
    if (expected.values !== undefined) throw new Error('Expected echoed values, but the answer is JSON, which echoes no values');
    for (const [field, messages] of wanted) {
      const got = errors[field];
      if (got === undefined) {
        throw new Error('Expected an error on the field ' + JSON.stringify(field) + '; the fields with errors are: ' + (Object.keys(errors).join(', ') || '(none)'));
      }
      for (const message of listOf(messages)) {
        if (!got.some((item) => (typeof message === 'string' ? item === message : message.test(item)))) {
          throw new Error('Expected the ' + JSON.stringify(field) + ' error ' + show(message) + ', got: ' + JSON.stringify(got));
        }
      }
    }
    return { status, text: body, errors };
  }

  if (type !== 'text/html') {
    throw new Error('Expected the page rendered again (text/html) or the INVALID_FORM JSON, got ' + (type === '' ? '(no content-type)' : type));
  }
  const text = visibleText(body);
  for (const [field, messages] of wanted) {
    for (const message of listOf(messages)) {
      if (!(typeof message === 'string' ? text.includes(message) : message.test(text))) {
        throw new Error('Expected the page to show the ' + JSON.stringify(field) + ' error ' + show(message) + '; its text is: ' + truncate(text));
      }
    }
  }
  if (expected.values !== undefined) {
    const echoed = echoedValues(body);
    for (const [field, value] of Object.entries(expected.values)) {
      const got = echoed.get(field);
      if (got !== undefined && got.includes(value)) continue;
      throw new Error(
        'Expected the page to echo ' + JSON.stringify(value) + ' in the field ' + JSON.stringify(field) + ', ' +
          (got === undefined ? 'found no such field' : 'got ' + got.map((item) => JSON.stringify(item)).join(', ')),
      );
    }
  }
  return { status, text };
}
