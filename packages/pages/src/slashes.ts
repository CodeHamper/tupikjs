// Slash trimming by index scans: each helper reads every character at most once, so the cost stays linear in
// the length of the input however many slashes it holds.

const SLASH = 0x2f;

/** `path` without its leading `/`. */
export function trimLeadingSlashes(path: string): string {
  let start = 0;
  while (start < path.length && path.charCodeAt(start) === SLASH) start++;
  return path.slice(start);
}

/** `path` without its trailing `/`. */
export function trimTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 0 && path.charCodeAt(end - 1) === SLASH) end--;
  return path.slice(0, end);
}

/** `path` without its leading and trailing `/`. */
export function trimSlashes(path: string): string {
  return trimTrailingSlashes(trimLeadingSlashes(path));
}
