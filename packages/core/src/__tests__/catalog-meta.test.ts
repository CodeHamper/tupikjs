import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { defineErrors } from '../catalog.js';
import { inspectRoutes, withTags } from '../meta.js';
import { createModule } from '../module.js';

const errors = defineErrors({
  EMAIL_NAO_VERIFICADO: { status: 403, title: 'E-mail não verificado' },
  CONTA_SUSPENSA: { status: 423, title: 'Conta suspensa', type: 'https://example.test/problems/suspensa' },
});

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

describe('defineErrors / ctx.fail', () => {
  it('builds typed definitions with their code', () => {
    expect(errors.EMAIL_NAO_VERIFICADO).toEqual({ code: 'EMAIL_NAO_VERIFICADO', status: 403, title: 'E-mail não verificado' });
  });

  it('rejects a non-error status with a teaching message', () => {
    expect(() => defineErrors({ OK: { status: 200, title: 'ok' } })).toThrow(
      'defineErrors: OK has status 200; use a 4xx or 5xx status',
    );
  });

  it('ctx.fail answers application/problem+json with the code', async () => {
    const app = createApp().register(
      createModule().post('/login', {
        access: 'public',
        errors: [errors.EMAIL_NAO_VERIFICADO, errors.CONTA_SUSPENSA],
        handler: (ctx) => ctx.fail('EMAIL_NAO_VERIFICADO', 'Confirme o e-mail antes de entrar.'),
      }),
    );
    const response = await app.fetch(request('/login', { method: 'POST' }));
    expect(response.status).toBe(403);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    await expect(response.json()).resolves.toEqual({
      status: 403,
      title: 'E-mail não verificado',
      code: 'EMAIL_NAO_VERIFICADO',
      detail: 'Confirme o e-mail antes de entrar.',
    });
  });

  it('includes the type when declared and keeps ctx headers', async () => {
    const app = createApp().register(
      createModule().get('/x', {
        access: 'public',
        errors: [errors.CONTA_SUSPENSA],
        handler: (ctx) => {
          ctx.header('x-trace', '1');
          return ctx.fail('CONTA_SUSPENSA');
        },
      }),
    );
    const response = await app.fetch(request('/x'));
    expect(response.status).toBe(423);
    expect(response.headers.get('x-trace')).toBe('1');
    await expect(response.json()).resolves.toMatchObject({ type: 'https://example.test/problems/suspensa' });
  });

  it('an undeclared code is a 500 with a teaching message', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp({ exposeErrors: true }).register(
      createModule().get('/x', {
        access: 'public',
        // @ts-expect-error -- CONTA_SUSPENSA is not in the route's `errors`.
        handler: (ctx) => ctx.fail('CONTA_SUSPENSA'),
      }),
    );
    const response = await app.fetch(request('/x'));
    expect(response.status).toBe(500);
    expect(await response.text()).toContain("GET /x: ctx.fail('CONTA_SUSPENSA') is not in the route's errors");
    error.mockRestore();
  });
});

describe('route meta', () => {
  it('describes access, errors and tags of every route', () => {
    const limited = withTags(async (_ctx, next) => next(), 'rate-limited');
    const app = createApp({ authenticate: () => ({ id: '1' }) })
      .use(withTags(async (_ctx, next) => next(), 'logged'))
      .register(
        createModule('/a')
          .use(limited)
          .get('/pub', { access: 'public', tags: ['docs'], handler: () => 'x' })
          .get('/auth', { access: 'authenticated', handler: () => 'x' })
          .get('/policy', { access: () => true, handler: () => 'x' })
          .get('/opt', { access: { auth: 'optional' }, handler: () => 'x' })
          .get('/own/:id', { access: { owner: () => '1' }, errors: [errors.CONTA_SUSPENSA], handler: () => 'x' }),
      );

    const routes = inspectRoutes(app);
    const byPath = Object.fromEntries(routes.map((route) => [route.path, route.meta]));
    expect(byPath['/a/pub']?.access).toBe('public');
    expect(byPath['/a/pub']?.auth).toBe('none');
    expect([...(byPath['/a/pub']?.tags ?? [])].sort()).toEqual(['docs', 'logged', 'rate-limited']);
    expect(byPath['/a/auth']).toMatchObject({ access: 'authenticated', auth: 'required' });
    expect(byPath['/a/policy']).toMatchObject({ access: 'policy', auth: 'required' });
    expect(byPath['/a/opt']).toMatchObject({ access: 'public', auth: 'optional' });
    expect(byPath['/a/own/:id']?.access).toBe('owner');
    expect(byPath['/a/own/:id']?.errors).toEqual([errors.CONTA_SUSPENSA]);
    expect(routes[0]).not.toHaveProperty('pipeline');
  });

  it('marks the declared contract too', () => {
    const module = createModule().get('/', { access: 'public', tags: ['x'], handler: () => 'x' });
    expect(module.routes[0]?.meta.access).toBe('public');
    expect([...(module.routes[0]?.meta.tags ?? [])]).toEqual(['x']);
  });
});

describe('ctx.redirect', () => {
  const appRedirecting = (url: string, status?: 301 | 302 | 303 | 307 | 308) =>
    createApp({ exposeErrors: true }).register(
      createModule().get('/', {
        access: 'public',
        handler: (ctx) => {
          ctx.header('set-cookie', 'a=1');
          return ctx.redirect(url, status);
        },
      }),
    );

  it('redirects to a relative or http(s) URL with 302 by default', async () => {
    const relative = await appRedirecting('/login?next=%2F').fetch(request('/'));
    expect(relative.status).toBe(302);
    expect(relative.headers.get('location')).toBe('/login?next=%2F');
    expect(relative.headers.get('set-cookie')).toBe('a=1');
    const absolute = await appRedirecting('https://example.test/x', 303).fetch(request('/'));
    expect(absolute.status).toBe(303);
    expect(absolute.headers.get('location')).toBe('https://example.test/x');
  });

  it.each(['javascript:alert(1)', '//evil.test', '/\\evil.test', 'data:text/html,x', 'https://a.test/\nx'])(
    'refuses %s',
    async (url) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const response = await appRedirecting(url).fetch(request('/'));
      expect(response.status).toBe(500);
      expect(await response.text()).toContain('ctx.redirect');
      error.mockRestore();
    },
  );
});

describe('ctx.cookie / ctx.setCookie', () => {
  it('reads request cookies and writes secure Set-Cookie headers', async () => {
    const app = createApp().register(
      createModule().get('/', {
        access: 'public',
        handler: (ctx) => {
          ctx.setCookie('seen', ctx.cookie('visit') ?? 'none', { path: '/' });
          return ctx.text(String(ctx.cookie('missing')));
        },
      }),
    );
    const response = await app.fetch(request('/', { headers: { cookie: 'visit=a%20b; other=1' } }));
    expect(await response.text()).toBe('undefined');
    expect(response.headers.get('set-cookie')).toBe('seen=a%20b; Path=/; Secure; HttpOnly; SameSite=Lax');
  });

  it('keeps both cookies when set twice', async () => {
    const app = createApp().register(
      createModule().get('/', {
        access: 'public',
        handler: (ctx) => ctx.setCookie('a', '1').setCookie('b', '2').json({ ok: true }),
      }),
    );
    const response = await app.fetch(request('/'));
    expect(response.headers.getSetCookie()).toEqual([
      'a=1; Secure; HttpOnly; SameSite=Lax',
      'b=2; Secure; HttpOnly; SameSite=Lax',
    ]);
  });
});
