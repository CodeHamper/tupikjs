import { createRedactor, maskUrlPasswords } from './redaction.js';
import type { ErrorDetail } from './redaction.js';

export { DEFAULT_REDACT_KEYS, IP_LOG_KEYS, MAX_LOG_DEPTH, maskIp } from './redaction.js';
export type { ErrorDetail } from './redaction.js';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogRecord {
  level: LogLevel;
  time: number;
  msg: string;
  [key: string]: unknown;
}

/** Receives one serialized JSON line per log call. */
export type LogSink = (line: string) => void;

export interface LoggerOptions {
  /** Minimum level written. Default `'info'`. */
  level?: LogLevel;
  /** Fields merged into every record. */
  base?: Record<string, unknown>;
  /** Default `console.log`. */
  sink?: LogSink;
  /**
   * Extra keys replaced by `'[redacted]'`, added to `DEFAULT_REDACT_KEYS`.
   * Matching ignores case, `-` and `_` and uses the last segment of a dotted
   * key (`'api_key'` hides `apiKey`, `headers.API-KEY`); keys containing a
   * credential word (`token`, `secret`, `session`...) are always redacted. Applied at any depth (objects and arrays) up to
   * `MAX_LOG_DEPTH`; deeper values become `'[truncated]'` and cycles
   * `'[circular]'`. Objects with `toJSON` (Date, URL) are written as their
   * `toJSON` output, redacted like the rest; inputs are never mutated.
   */
  redact?: readonly string[];
  /** Masks values under `IP_LOG_KEYS` (IPv4 → `/24`, IPv6 → `/48`). Default `true`. */
  maskIp?: boolean;
  /**
   * How much of an `Error` is written: `'name'`, `'message'` (default) or
   * `'stack'`. Stacks reveal paths and code: enable `'stack'` only outside
   * production. Messages may carry user data; use `'name'` when they can.
   */
  errorDetail?: ErrorDetail;
  /** Clock in milliseconds. Default `Date.now`. */
  now?: () => number;
}

export interface Logger {
  debug(msg: string, fields?: Record<string, unknown>): void;
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
  /** A logger that adds `bindings` to every record (per-call fields still win). */
  child(bindings: Record<string, unknown>): Logger;
}

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const satisfies Record<LogLevel, number>;
const RESERVED = new Set(['level', 'time', 'msg']);

interface LoggerConfig {
  threshold: number;
  sink: LogSink;
  clean: (value: unknown) => unknown;
  now: () => number;
}

function write(config: LoggerConfig, bindings: Record<string, unknown>, level: LogLevel, msg: string, fields: Record<string, unknown> | undefined): void {
  if (LEVELS[level] < config.threshold) return;
  const text = maskUrlPasswords(msg);
  try {
    const record: LogRecord = { level, time: config.now(), msg: text };
    let line: string;
    try {
      const merged = fields === undefined ? bindings : { ...bindings, ...fields };
      // A plain object always comes back as a plain object (see `createRedactor`).
      const cleaned = config.clean(merged) as Record<string, unknown>;
      for (const [key, value] of Object.entries(cleaned)) {
        if (!RESERVED.has(key)) record[key] = value;
      }
      line = JSON.stringify(record);
    } catch {
      line = JSON.stringify({ level, time: record.time, msg: text, logError: 'unserializable fields' });
    }
    config.sink(line);
  } catch {
    // A logger must never take the application down: clock and sink failures are swallowed.
  }
}

function build(config: LoggerConfig, bindings: Record<string, unknown>): Logger {
  return {
    debug: (msg, fields) => write(config, bindings, 'debug', msg, fields),
    info: (msg, fields) => write(config, bindings, 'info', msg, fields),
    warn: (msg, fields) => write(config, bindings, 'warn', msg, fields),
    error: (msg, fields) => write(config, bindings, 'error', msg, fields),
    child: (extra) => build(config, { ...bindings, ...extra }),
  };
}

/**
 * Structured JSON logger: one JSON object per call, written to `sink`.
 * Runtime-agnostic. Redacts `DEFAULT_REDACT_KEYS` (plus `redact`) at any
 * depth, masks IPs by default and masks the password of `scheme://user:password@host`
 * URLs in strings and messages.
 */
export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? 'info';
  if (!Object.hasOwn(LEVELS, level)) {
    throw new RangeError(`createLogger(): unknown level ${JSON.stringify(level)}`);
  }
  const config: LoggerConfig = {
    threshold: LEVELS[level],
    sink: options.sink ?? ((line) => console.log(line)),
    clean: createRedactor(options),
    now: options.now ?? Date.now,
  };
  return build(config, { ...options.base });
}
