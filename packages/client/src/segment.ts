/**
 * Encodes one URL path segment. `.` and `..` are rejected: `encodeURIComponent`
 * leaves them as-is (and URL parsers also treat `%2E%2E` as a dot segment), so
 * they would make the request path relative (`rpc['..']`, `params: { id: '..' }`).
 */
export function encodeSegment(value: string): string {
  if (value === '.' || value === '..') throw new TypeError('Invalid path segment: ' + JSON.stringify(value));
  return encodeURIComponent(value);
}
