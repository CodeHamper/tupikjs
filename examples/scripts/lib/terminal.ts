export type LineKind =
  | 'command'
  | 'status-2xx'
  | 'status-3xx'
  | 'status-4xx'
  | 'status-5xx'
  | 'header'
  | 'body'
  | 'dim'
  | 'audit'
  | 'note'
  | 'blank';

export interface Line {
  readonly text: string;
  readonly kind: LineKind;
}

export const MAX_COLUMNS = 108;
const ELLIPSIS = '…';

/** Replace values that change between runs. */
export function mask(text: string): string {
  return text
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, ELLIPSIS)
    .replace(/sha256=[0-9a-f]+/gi, `sha256=${ELLIPSIS}`)
    .replace(/v1=[0-9a-f]+/gi, `v1=${ELLIPSIS}`)
    .replace(/tpk_[A-Za-z0-9_-]+/g, ELLIPSIS)
    .replace(/("password"\s*:\s*)"[^"]*"/g, `$1"${ELLIPSIS}"`)
    .replace(/\b\d{4}-\d{2}-\d{2}T[0-9:.]+Z\b/g, ELLIPSIS)
    .replace(/\b[0-9a-f]{32,}\b/gi, ELLIPSIS);
}

export function clamp(text: string): string {
  const masked = mask(text);
  return masked.length > MAX_COLUMNS ? `${masked.slice(0, MAX_COLUMNS - 1)}${ELLIPSIS}` : masked;
}

export function statusKind(status: number): LineKind {
  if (status >= 500) return 'status-5xx';
  if (status >= 400) return 'status-4xx';
  if (status >= 300) return 'status-3xx';
  return 'status-2xx';
}

/** Pack a curl command into lines that fit the terminal. */
export function command(parts: readonly string[]): Line[] {
  const continuation = '    ';
  const lines: string[] = [];
  let current = '$ ';

  for (const part of parts) {
    if (current === '$ ') {
      current += part;
    } else if (current.length + 1 + part.length <= MAX_COLUMNS) {
      current += ` ${part}`;
    } else {
      lines.push(`${current} \\`);
      current = continuation + part;
    }
  }
  lines.push(current);
  return lines.map((text) => ({ text: clamp(text), kind: 'command' as const }));
}

export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Keep the first `maximum` lines, then the `…` marker. */
export function limitLines(text: string, maximum: number): Line[] {
  const lines = text.split('\n');
  const kept = lines.slice(0, maximum).map((line): Line => ({ text: clamp(line), kind: 'body' }));
  if (lines.length > maximum) kept.push({ text: ELLIPSIS, kind: 'dim' });
  return kept;
}

export const blank = (): Line => ({ text: '', kind: 'blank' });
