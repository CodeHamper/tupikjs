import { T } from '../shell/T.js';

interface TypeRow {
  type: string;
  shape: string;
}

function TypesTable({ rows }: { rows: readonly TypeRow[] }) {
  return (
    <div class="api-table-wrap">
      <table class="api-table">
        <thead>
          <tr>
            <th>
              <T en="Type" pt="Tipo" />
            </th>
            <th>
              <T en="Shape" pt="Formato" />
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr>
              <td>
                <code>{row.type}</code>
              </td>
              <td>
                <code>{row.shape}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const storageRows: readonly TypeRow[] = [
  { type: 'Storage', shape: "get<T>(key) · set<T>(key, value, options?) · delete(key): Promise<boolean> · clear() · keys?(prefix?)" },
  { type: 'StorageEntryOptions', shape: '{ ttlMs?: number }' },
  { type: 'MemoryStorageOptions', shape: '{ now?: () => number }' },
];

const loggerRows: readonly TypeRow[] = [
  { type: 'LogLevel', shape: "'debug' | 'info' | 'warn' | 'error'" },
  {
    type: 'LoggerOptions',
    shape:
      "{ level?; base?; sink?: LogSink; redact?: readonly string[]; maskIp?: boolean; errorDetail?: 'name' | 'message' | 'stack'; now?: () => number }",
  },
  { type: 'Logger', shape: 'debug · info · warn · error (msg, fields?) · child(bindings)' },
  { type: 'LogRecord', shape: '{ level: LogLevel; time: number; msg: string; [key: string]: unknown }' },
  { type: 'LogSink', shape: '(line: string) => void' },
];

const tracingRows: readonly TypeRow[] = [
  { type: 'SpanLike', shape: 'setAttribute(key, value) · setStatus?(status) · recordException?(error) · end()' },
  { type: 'TracerLike', shape: 'startSpan(name, options?: { attributes?; kind?; links? }, context?): SpanLike' },
  {
    type: 'TracingOptions',
    shape: "{ tracer?: TracerLike; attributes?: Record<string, unknown>; errorDetail?: 'name' | 'message' }",
  },
  {
    type: 'RuntimeTracer',
    shape: 'span<T>(name, fn: (span) => T | Promise<T>, options?: { attributes?; kind?; links?; context? }): Promise<T> · readonly enabled',
  },
  {
    type: 'parseTraceparent / formatTraceparent',
    shape: '(header) => SpanContextLike | undefined · (spanContext) => string | undefined',
  },
  {
    type: 'createAttributeRedactor',
    shape: '({ redact?, maskIp?, sensitive? }) => (attributes) => flat, redacted attributes',
  },
];

export function StorageTable() {
  return <TypesTable rows={storageRows} />;
}

export function LoggerTable() {
  return <TypesTable rows={loggerRows} />;
}

export function TracingTable() {
  return <TypesTable rows={tracingRows} />;
}
