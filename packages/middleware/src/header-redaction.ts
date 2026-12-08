/**
 * Header-name redaction shared by `logger` and `errorReporter`. The exact
 * `DEFAULT_REDACT_KEYS` list misses provider and custom credential headers
 * (`asaas-access-token`, `x-hub-signature-256`, `x-session-id`...), so any
 * header whose name looks like a credential is redacted too.
 */

/** Name fragments that mark a header as carrying a credential or a session. */
const CREDENTIAL_NAME = /auth|token|secret|signature|passw|session|api-?key|cookie|csrf|xsrf/i;

const NONE: ReadonlySet<string> = new Set();

/** True when `name` (a header name) is in `redacted` (lowercase names) or looks like a credential. */
export function isSensitiveHeader(name: string, redacted: ReadonlySet<string> = NONE): boolean {
  return redacted.has(name.toLowerCase()) || CREDENTIAL_NAME.test(name);
}
