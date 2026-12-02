import { describe, expect, it } from 'vitest';
import { findings } from './helpers.js';

const RULE = 'tupik/no-log-request-data';

describe('tupik/no-log-request-data', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['console.log(ctx.body)', `console.log('payload', ctx.body);`, /request body/],
    ['logger.info with request headers', `logger.info({ headers: ctx.req.headers });`, /request headers/],
    ['ctx.headers', `ctx.logger.warn(ctx.headers);`, /request headers/],
    ['Authorization header value', `console.debug(request.headers.get('Authorization'));`, /"authorization" header/],
    ['cookie header value', `this.log.error(c.req.raw.headers.get('cookie'));`, /"cookie" header/],
    ['token variable', 'console.log(`issued ${token}`);', /credential/],
    ['shorthand password', `logger.error({ password, user });`, /credential/],
    ['member access to a secret', `console.info(user.accessToken);`, /credential/],
  ];

  it.each(positives)('flags %s', (_name, source, what) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(what);
    expect(result[0]?.message).toMatch(/redact/);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['safe fields', `logger.info({ requestId: ctx.requestId, path: ctx.path, status: 200 });`],
    ['the word token in a string', `console.log('token refreshed for', user.id);`],
    ['a property of the token, not the token', `console.log(token.length);`],
    ['response body of a fetch', `console.log(await res.text());`],
    ['non-logger call', `analytics.track(ctx.body);`],
    ['other header', `console.log(ctx.req.headers.get('user-agent'));`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });
});
