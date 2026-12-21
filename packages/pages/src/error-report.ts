/** Options of `reportErrors`. */
export interface ReportErrorsOptions {
  /** DSN of the project, as `https://<key>@<host>/<projectId>`. Required. */
  readonly dsn: string;
  /**
   * Base address of the collector, for a relay or a self-hosted one (`https://relay.example`). The default is the
   * host of the DSN. The path of the project and the key in the query are added by the helper.
   */
  readonly endpoint?: string;
  /** Default `true`. With `false` nothing is installed and the returned function does nothing. */
  readonly enabled?: boolean;
  /**
   * Default `false`: every address in the event (the page address, and the addresses inside the message and the
   * stack) is sent without its query string, because a query often holds a token or an identifier. `true` keeps the
   * query. The fragment is never sent: it is often where a token is put (`#access_token=`).
   */
  readonly includeQuery?: boolean;
}

const DSN_FORMAT = 'https://<key>@<host>/<projectId>';
/** The same message from the same source is sent once in this window: an error in a render loop is one report. */
const DEDUPE_MS = 2000;
const MAX_MESSAGE = 1024;
// A `keepalive` request has a small body budget in the browser; a stack beyond this adds nothing to a report.
const MAX_STACK = 8192;
const MAX_SEEN = 100;

function httpUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/**
 * An address inside a text: an absolute http(s) URL, or a path with a query or fragment (`/api/session?x=1`). A
 * character that cannot be part of a URL (space, quote, bracket) ends it.
 */
const ADDRESS_IN_TEXT = /https?:\/\/[^\s'"<>()[\]{}]+|\/[^\s'"<>()[\]{}]*[?#][^\s'"<>()[\]{}]*/g;
/** A line and column after an address in a stack frame, kept when the address is cut. */
const POSITION_SUFFIX = /(?::\d+){0,2}$/;

/** Removes the fragment, and the query unless `includeQuery`, from every address in `text`. */
function scrubAddresses(text: string, includeQuery: boolean): string {
  return text.replace(ADDRESS_IN_TEXT, (match) => {
    const position = POSITION_SUFFIX.exec(match)?.[0] ?? '';
    let address = match.slice(0, match.length - position.length);
    const hash = address.indexOf('#');
    if (hash !== -1) address = address.slice(0, hash);
    if (!includeQuery) {
      const query = address.indexOf('?');
      if (query !== -1) address = address.slice(0, query);
    }
    return address + position;
  });
}

function withoutTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
  return value.slice(0, end);
}

/**
 * Address the events of a DSN are posted to: `<base>/api/<projectId>/store/?sentry_key=<key>`, the JSON event
 * endpoint that the collectors compatible with the common error SDKs accept. The base is the origin of the DSN, plus
 * the path before the project id when the DSN has one, or `endpoint` when given.
 *
 * Throws a `TypeError` that names the expected format when the DSN is not an http(s) URL, has no key, or does not
 * end in a project id; and when `endpoint` is not an http(s) URL. A wrong DSN is a configuration mistake, and it
 * should be loud while developing rather than silent in production.
 */
export function errorEndpoint(dsn: string, endpoint?: string): string {
  const invalid = (): TypeError => new TypeError(`tupik-pages: invalid error reporting DSN; expected ${DSN_FORMAT}`);
  const url = httpUrl(dsn);
  if (url === undefined || url.username === '') throw invalid();
  let key: string;
  try {
    key = decodeURIComponent(url.username);
  } catch {
    throw invalid();
  }
  const cut = url.pathname.lastIndexOf('/');
  const projectId = url.pathname.slice(cut + 1);
  if (projectId === '') throw invalid();

  let base = url.origin + url.pathname.slice(0, cut);
  if (endpoint !== undefined) {
    const target = httpUrl(endpoint);
    if (target === undefined) throw new TypeError('tupik-pages: invalid error reporting endpoint; expected an http(s) URL');
    base = target.origin + target.pathname;
  }
  return `${withoutTrailingSlashes(base)}/api/${encodeURIComponent(projectId)}/store/?sentry_key=${encodeURIComponent(key)}`;
}

type Source = 'window.onerror' | 'unhandledrejection';

interface Report {
  readonly message: string;
  readonly type: string;
  readonly stack: string | undefined;
}

function stackOf(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  return typeof error.stack === 'string' && error.stack !== '' ? error.stack : undefined;
}

function rejectionReport(reason: unknown): Report {
  if (reason instanceof Error) return { message: reason.message || reason.name, type: reason.name, stack: stackOf(reason) };
  let message: string;
  try {
    message = String(reason);
  } catch {
    // An object without `toString` (a null prototype) cannot be turned into a string.
    message = 'Unhandled rejection';
  }
  return { message, type: 'UnhandledRejection', stack: undefined };
}

/**
 * Reports the uncaught errors and the unhandled promise rejections of the page to an error collector, as one JSON
 * `POST` each. Returns a function that removes the two listeners it installed. On the server (no `window`) and with
 * `enabled: false` it installs nothing, and the DSN is not even read; otherwise a malformed DSN throws (see
 * `errorEndpoint`).
 *
 * The key in a DSN is public by design: it is made to live in the browser, and the collector uses it to limit the
 * rate per key and to revoke by rotation. Even so, prefer to inject the DSN at build time (`import.meta.env` in
 * Vite) rather than to write it in the source, so that it can be rotated without a commit, and call this only when
 * it is set.
 *
 * The event carries the address of the page, the message and the stack of the error, and nothing else: no cookies, no
 * headers, no DOM content, no referrer, and the request is sent without credentials. Every address in it (the page
 * address, and the URLs inside the message and the stack) loses its fragment and its query string, unless
 * `includeQuery: true`; the fragment is never sent. A path is not cut: a path can carry data too (`/users/ana@x.com`,
 * `/reset/<token>`), and a message can quote text from the page. Whether to report from a page is the decision of the
 * caller.
 *
 * The event is the plain JSON event of the common error SDKs: `message`, `level`, `platform`, `timestamp`,
 * `exception.values[0]` with `type` and `value`, `request.url`, and `tags.source` (`window.onerror` or
 * `unhandledrejection`). The stack goes as the string the browser gave, in `extra.stacktrace`: the format of a
 * stack differs between engines, and parsing it into frames is the weight this helper leaves out.
 *
 * A report never breaks the page: a failed request is dropped, without a retry. The same message from the same
 * source within two seconds is sent once.
 */
export function reportErrors(options: ReportErrorsOptions): () => void {
  if (typeof window === 'undefined' || options.enabled === false) return () => {};
  const target = errorEndpoint(options.dsn, options.endpoint);
  const includeQuery = options.includeQuery === true;
  const seen = new Map<string, number>();

  const send = (source: Source, report: Report): void => {
    // Nothing here may throw: an error raised while reporting one would be reported in turn.
    try {
      const message = scrubAddresses(report.message, includeQuery).slice(0, MAX_MESSAGE);
      const now = Date.now();
      const key = `${source}\n${message}`;
      const last = seen.get(key);
      if (last !== undefined && now - last < DEDUPE_MS) return;
      if (seen.size >= MAX_SEEN) seen.clear();
      seen.set(key, now);

      const event = {
        platform: 'javascript',
        level: 'error',
        timestamp: now / 1000,
        message,
        exception: { values: [{ type: report.type, value: message }] },
        request: { url: scrubAddresses(window.location.href, includeQuery) },
        tags: { source },
        ...(report.stack === undefined ? {} : { extra: { stacktrace: scrubAddresses(report.stack, includeQuery).slice(0, MAX_STACK) } }),
      };
      fetch(target, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(event),
        keepalive: true,
        mode: 'cors',
        credentials: 'omit',
      }).catch(() => {});
    } catch {
      // Dropped: see above.
    }
  };

  const onError = (event: ErrorEvent): void => {
    const error: unknown = event.error;
    send('window.onerror', {
      message: event.message || 'Script error',
      type: error instanceof Error ? error.name : 'Error',
      stack: stackOf(error),
    });
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    send('unhandledrejection', rejectionReport(event.reason));
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
