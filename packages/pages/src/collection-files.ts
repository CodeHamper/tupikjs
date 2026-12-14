import type { StandardSchemaV1 } from '@tupik/core';

/** Where the slug of an entry comes from: the file name, the path, or a function of the key and the parsed data. */
export type SlugOption = 'basename' | 'path' | ((file: string, data: unknown) => string);

/** A path with `/` separators and without empty, `.` or `..` segments, so it never starts with `/` or climbs out. */
function cleanPath(path: string): string {
  return path
    .split(/[/\\]/)
    .filter((segment) => segment !== '' && segment !== '.' && segment !== '..')
    .join('/');
}

/** What a value of `files` is, for the error that rejects it. */
export function typeName(value: unknown): string {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}

/**
 * The function that names each entry, from the `slug` and `base` options (checked once, before any file). `label`
 * starts the errors (`content`, `data`) and `extensions` are the ones dropped from the file name.
 */
export function slugResolver(
  label: string,
  extensions: readonly string[],
  slug: SlugOption | undefined,
  base: string | undefined,
): (file: string, data: unknown) => string {
  const fileName = new RegExp(`([^/\\\\]+?)(?:\\.(?:${extensions.join('|')}))?$`, 'i');
  const extension = new RegExp(`\\.(?:${extensions.join('|')})$`, 'i');
  if (base !== undefined && slug !== 'path') throw new Error(`${label}: \`base\` only applies with slug: 'path'`);
  if (slug === undefined || slug === 'basename') return (file) => (fileName.exec(file) as RegExpExecArray)[1] as string;
  if (typeof slug === 'function') {
    return (file, data) => {
      const value: unknown = slug(file, data);
      if (typeof value !== 'string' || value === '') {
        throw new Error(`${label}: "${file}": the \`slug\` function must return a non-empty string, got ${typeof value === 'string' ? '""' : typeName(value)}`);
      }
      return value;
    };
  }
  if (slug !== 'path') throw new Error(`${label}: \`slug\` must be 'basename', 'path' or a function`);
  const prefix = base === undefined ? '' : cleanPath(base);
  return (file) => {
    const path = cleanPath(file);
    if (prefix === '') return path.replace(extension, '');
    if (!path.startsWith(`${prefix}/`)) throw new Error(`${label}: "${file}" is not under base "${base as string}"`);
    return path.slice(prefix.length + 1).replace(extension, '');
  };
}

export function issueText(issues: readonly StandardSchemaV1.Issue[]): string {
  return issues
    .map((issue) => (issue.path ?? []).map((part) => String(typeof part === 'object' ? part.key : part)).join('.') + ': ' + issue.message)
    .join('; ');
}
