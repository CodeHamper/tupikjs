import type { PrincipalRequest } from '@tupik/testing';
import { APP_ORIGIN } from './app.js';

const CSRF_COOKIE = '__Host-tupik_csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

interface FetchApp {
  fetch(request: Request): Promise<Response>;
}

/** A browser tab on the app: keeps cookies, echoes the CSRF cookie on writes, sends the selected workspace. */
export function browser(app: FetchApp) {
  const jar = new Map<string, string>();
  let workspaceId: string | undefined;

  async function fetch(input: Request): Promise<Response> {
    const headers = new Headers(input.headers);
    headers.set('origin', APP_ORIGIN);
    headers.set('cookie', [...jar].map(([name, value]) => `${name}=${value}`).join('; '));
    if (!SAFE_METHODS.has(input.method)) headers.set('x-csrf-token', jar.get(CSRF_COOKIE) ?? '');
    if (workspaceId !== undefined) headers.set('x-workspace-id', workspaceId);
    const response = await app.fetch(new Request(input, { headers }));
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      if (/max-age=0/i.test(cookie)) jar.delete(name);
      else jar.set(name, pair.slice(name.length + 1));
    }
    return response;
  }

  function send(method: string, path: string, body?: unknown): Promise<Response> {
    const init: RequestInit = body === undefined ? { method } : { method, body: JSON.stringify(body), headers: { 'content-type': 'application/json' } };
    return fetch(new Request(APP_ORIGIN + path, init));
  }

  return {
    fetch,
    send,
    useWorkspace(id: string): void {
      workspaceId = id;
    },
    /** Signs in, then reloads so the CSRF token is bound to the new session. */
    async signIn(email: string, password: string): Promise<Response> {
      await send('GET', '/auth/me');
      const response = await send('POST', '/auth/login', { email, password });
      await send('GET', '/auth/me');
      return response;
    },
    async signUp(account: { email: string; password: string; name: string; workspace: string }): Promise<{ userId: string; workspaceId: string }> {
      await send('GET', '/auth/me');
      const response = await send('POST', '/auth/signup', account);
      await send('GET', '/auth/me');
      return (await response.json()) as { userId: string; workspaceId: string };
    },
    /** The CSRF cookie and header of this tab as plain headers (for requests sent without the tab). */
    csrfHeaders(): Record<string, string> {
      const token = jar.get(CSRF_COOKIE) ?? '';
      return { cookie: `${CSRF_COOKIE}=${token}`, 'x-csrf-token': token };
    },
    /** This tab as a principal for `generateAccessTests` and `fuzz`. */
    principal(): PrincipalRequest {
      return {
        cookies: Object.fromEntries(jar),
        headers: { 'x-csrf-token': jar.get(CSRF_COOKIE) ?? '', ...(workspaceId === undefined ? {} : { 'x-workspace-id': workspaceId }) },
      };
    },
  };
}

export type Browser = ReturnType<typeof browser>;
