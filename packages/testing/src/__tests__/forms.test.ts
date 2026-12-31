import { createApp } from '@tupik/core';
import { actionError, createPages, definePage } from '@tupik/pages';
import type { FormState } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { createTestApp, expectFormErrors, expectRedirect } from '../index.js';

const errorsOf = (form: FormState | undefined, field: string) => (form?.errors[field] ?? []).map((message) => h('p', { class: 'error' }, message));

const Signup = s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }).secret(), bio: s.string().optional() });

/** A sign-up page with one form, a settings page with two named forms and an account page whose form is looser than the page. */
function buildApp() {
  const seen: { fields?: unknown; cookie?: string | null } = {};
  const pages = createPages({
    pages: {
      '/pages/signup.tsx': definePage({
        access: 'public',
        component: ({ form }) =>
          h(
            'form',
            { method: 'post' },
            h('input', { name: 'email', type: 'email', value: form?.values['email'] ?? '' }),
            errorsOf(form, 'email'),
            h('input', { name: 'password', type: 'password' }),
            errorsOf(form, 'password'),
            h('textarea', { name: 'bio' }, form?.values['bio'] ?? ''),
            errorsOf(form, '_form'),
            h('button', null, 'Sign up'),
          ),
        action: {
          input: Signup,
          handle: (ctx, input) => {
            seen.fields = input;
            seen.cookie = ctx.req.headers.get('cookie');
            if (input.email === 'taken@example.com') return actionError({ email: 'This e-mail is <already> registered' });
            if (input.email === 'slow@example.com') return actionError({ _form: 'Try again later' }, 429);
            if (input.email === 'home@example.com') return undefined;
            return ctx.header('set-cookie', 'session=abc; Path=/; HttpOnly').redirect('/welcome?new=1', 303);
          },
        },
      }),
      '/pages/settings.tsx': definePage({
        access: 'public',
        component: ({ form }) => h('main', null, h('p', null, `rejected: ${form?.action ?? 'none'}`), errorsOf(form, 'name')),
        actions: {
          rename: { input: s.object({ name: s.string({ min: 2 }) }), handle: () => undefined },
          remove: { input: s.object({}), handle: (ctx) => ctx.redirect('/', 303) },
        },
      }),
      '/pages/account.tsx': definePage({
        access: 'authenticated',
        component: () => h('p', null, 'account'),
        // Looser than the page: a rejected post answers JSON, never the page a visitor could not open.
        action: { access: 'public', input: s.object({ code: s.string({ min: 6 }) }), handle: () => undefined },
      }),
      '/pages/upload.tsx': definePage({
        access: 'public',
        component: () => h('p', null, 'upload'),
        action: {
          input: s.object({ title: s.string() }),
          handle: async (ctx) => Response.json({ type: (ctx.req.headers.get('content-type') ?? '').split(';')[0] }),
        },
      }),
    },
  });
  const app = createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
  return { t: createTestApp(app), seen };
}

describe('submitForm', () => {
  it('posts urlencoded fields as a browser form does, and the action redirects', async () => {
    const { t, seen } = buildApp();

    const response = await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse' });

    expect(seen.fields).toEqual({ email: 'ana@example.com', password: 'correct horse' });
    expect(expectRedirect(response)).toBe('/welcome?new=1');
    expect(response.header('set-cookie')).toContain('session=abc');
  });

  it('redirects to the page itself when the action returns nothing', async () => {
    const { t } = buildApp();
    const response = await t.submitForm('/signup', { email: 'home@example.com', password: 'correct horse' });
    expect(expectRedirect(response, { location: '/signup' })).toBe('/signup');
  });

  it('names the action in the query and keeps the rest of the query', async () => {
    const { t } = buildApp();

    const renamed = await t.submitForm('/settings', { name: 'Ana' }, { action: 'rename', query: { tab: 'profile' } });
    expect(expectRedirect(renamed)).toBe('/settings?tab=profile');

    const removed = await t.submitForm('/settings', {}, { action: 'remove' });
    expect(expectRedirect(removed, { location: '/' })).toBe('/');
  });

  it('sends cookies and headers, and a caller header wins over the defaults', async () => {
    const { t, seen } = buildApp();

    await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse' }, { cookies: { session: 'abc' } });
    expect(seen.cookie).toBe('session=abc');

    // The page refuses a form posted from another origin: the default `origin` is the one of the test app.
    const foreign = await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse' }, { headers: { origin: 'https://evil.example' } });
    expect(foreign.status).toBe(403);
  });

  it('writes a checked box as "on", leaves an unchecked one out and repeats a list', async () => {
    const received: Record<string, string[]> = {};
    const t = createTestApp({
      fetch: async (request: Request) => {
        const form = await request.formData();
        for (const name of new Set(form.keys())) received[name] = form.getAll(name).map(String);
        return new Response(request.headers.get('content-type'));
      },
    });

    const response = await t.submitForm('/any', { terms: true, news: false, age: 42, tags: ['a', 'b'], note: undefined, gone: null });

    expect(response.text).toBe('application/x-www-form-urlencoded;charset=UTF-8');
    expect(received).toEqual({ terms: ['on'], age: ['42'], tags: ['a', 'b'] });
  });

  it('posts multipart when asked or when a field is a file', async () => {
    const { t } = buildApp();

    const asked = await t.submitForm<{ type: string }>('/upload', { title: 'x' }, { multipart: true });
    expect(asked.body.type).toBe('multipart/form-data');

    const file = await t.submitForm<{ type: string }>('/upload', { title: 'x', avatar: new Blob(['png'], { type: 'image/png' }) });
    expect(file.body.type).toBe('multipart/form-data');

    const plain = await t.submitForm<{ type: string }>('/upload', { title: 'x' });
    expect(plain.body.type).toBe('application/x-www-form-urlencoded');
  });

  it('passes a FormData or URLSearchParams through as it is', async () => {
    const { t, seen } = buildApp();
    const data = new FormData();
    data.set('email', 'bia@example.com');
    data.set('password', 'correct horse');
    expectRedirect(await t.submitForm('/signup', data));
    expect(seen.fields).toEqual({ email: 'bia@example.com', password: 'correct horse' });

    expectRedirect(await t.submitForm('/signup', new URLSearchParams({ email: 'caio@example.com', password: 'correct horse' })));
    expect(seen.fields).toEqual({ email: 'caio@example.com', password: 'correct horse' });
  });

  it('refuses an action name the page could not declare, and an unknown one is a 404 of the page', async () => {
    const { t } = buildApp();
    expect(() => t.submitForm('/settings', {}, { action: 'a b' })).toThrow('submitForm: "a b" is not an action name; use letters, digits, _ and -');
    expect((await t.submitForm('/settings', {}, { action: 'nope' })).status).toBe(404);
  });
});

describe('expectRedirect', () => {
  const redirect = (status: number, location?: string): Response => new Response(null, { status, headers: location === undefined ? {} : { location } });

  it('returns the location of a 303, or of the status asked for', () => {
    expect(expectRedirect(redirect(303, '/done'))).toBe('/done');
    expect(expectRedirect(redirect(302, '/login'), { status: 302 })).toBe('/login');
  });

  it('compares the location with a string or a pattern, and an absolute location by its path', () => {
    expect(expectRedirect(redirect(303, '/posts/41?saved=1'), { location: /^\/posts\/\d+/ })).toBe('/posts/41?saved=1');
    expect(expectRedirect(redirect(303, 'http://test.local/done?x=1#top'), { location: '/done?x=1#top' })).toBe('http://test.local/done?x=1#top');
    expect(() => expectRedirect(redirect(303, '/done'), { location: '/other' })).toThrow('Expected a redirect to /other, got /done');
    expect(() => expectRedirect(redirect(303, '/done'), { location: /^\/posts/ })).toThrow('Expected a redirect to /^\\/posts/, got /done');
  });

  it('says what came instead of the redirect', async () => {
    const { t } = buildApp();
    const rejected = await t.submitForm('/signup', { email: 'nope', password: 'short' });
    expect(() => expectRedirect(rejected)).toThrow(/^Expected a 303 redirect, got 422 \(text\/html/);
    expect(() => expectRedirect(redirect(302, '/x'))).toThrow('Expected a 303 redirect, got 302 (location: /x)');
    expect(() => expectRedirect(redirect(303))).toThrow('Expected a 303 redirect with a location header, got none');
  });
});

describe('expectFormErrors', () => {
  it('accepts the page rendered again with the messages and the echoed values', async () => {
    const { t } = buildApp();
    const response = await t.submitForm('/signup', { email: 'taken@example.com', password: 'correct horse', bio: 'Hi & bye' });

    const rejection = await expectFormErrors(response, {
      errors: { email: 'This e-mail is <already> registered' },
      values: { email: 'taken@example.com', bio: 'Hi & bye' },
    });

    expect(rejection.status).toBe(422);
    expect(rejection.errors).toBeUndefined();
    expect(rejection.text).toContain('This e-mail is <already> registered');
    // A secret field is never echoed: the page holds no trace of it.
    expect(response.text).not.toContain('correct horse');
  });

  it('checks the status, 422 unless another is asked for', async () => {
    const { t } = buildApp();
    const slow = await t.submitForm('/signup', { email: 'slow@example.com', password: 'correct horse' });

    await expectFormErrors(slow, { status: 429, errors: { _form: /try again/i } });
    await expect(expectFormErrors(slow)).rejects.toThrow('Expected the form to be rejected with 422, got 429');

    const accepted = await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse' });
    await expect(expectFormErrors(accepted)).rejects.toThrow('Expected the form to be rejected with 422, got 303 (location: /welcome?new=1)');
  });

  it('fails on a message or a value the page does not show', async () => {
    const { t } = buildApp();
    const response = await t.submitForm('/signup', { email: 'nope', password: 'short' });

    await expectFormErrors(response);
    await expect(expectFormErrors(response, { errors: { email: 'no such message' } })).rejects.toThrow(
      'Expected the page to show the "email" error "no such message"; its text is:',
    );
    await expect(expectFormErrors(response, { errors: { email: [/e-?mail/i, /never there/] } })).rejects.toThrow('the "email" error /never there/');
    await expect(expectFormErrors(response, { values: { email: 'other@example.com' } })).rejects.toThrow(
      'Expected the page to echo "other@example.com" in the field "email", got "nope"',
    );
    await expect(expectFormErrors(response, { values: { nickname: 'x' } })).rejects.toThrow('Expected the page to echo "x" in the field "nickname", found no such field');
  });

  it('reads the name of the rejected action from what the page shows', async () => {
    const { t } = buildApp();
    const response = await t.submitForm('/settings', { name: 'A' }, { action: 'rename' });
    const rejection = await expectFormErrors(response);
    expect(rejection.text).toContain('rejected: rename');
  });

  it('compares the errors by field when the answer is the INVALID_FORM JSON', async () => {
    const { t } = buildApp();
    const response = await t.submitForm('/account', { code: '123' });

    const rejection = await expectFormErrors(response, { errors: { code: /6/ } });
    expect(rejection.errors).toEqual({ code: [expect.stringMatching(/6/)] });

    await expect(expectFormErrors(response, { errors: { other: 'x' } })).rejects.toThrow('Expected an error on the field "other"; the fields with errors are: code');
    await expect(expectFormErrors(response, { errors: { code: 'not this' } })).rejects.toThrow('Expected the "code" error "not this", got:');
    await expect(expectFormErrors(response, { values: { code: '123' } })).rejects.toThrow('the answer is JSON, which echoes no values');
  });

  it('reads the page text past comments, script, style and template elements and tags as before', async () => {
    const text = async (html: string): Promise<string> =>
      (await expectFormErrors(new Response(html, { status: 422, headers: { 'content-type': 'text/html' } }))).text;

    // Comments: closed, empty, `<!-->` whose `-->` starts inside the opener, and unclosed ones.
    expect(await text('a<!-- hidden -->b')).toBe('a b');
    expect(await text('a<!---->b')).toBe('a b');
    expect(await text('a<!-->hidden-->b')).toBe('a b');
    expect(await text('a<!--->b')).toBe('a b');
    expect(await text('a<!-- open > b')).toBe('a b');
    expect(await text('a<!-- open')).toBe('a<!-- open');
    // Script, style and template: any case, spaces before `>` of the closing tag, the name as a whole word.
    expect(await text('a<SCRIPT type="x">hidden</script >b<Style>hidden</STYLE\n\t>c<template><p>hidden</p></template>d')).toBe('a b c d');
    expect(await text('a<style>hidden</style\u00a0\u3000\ufeff>b')).toBe('a b');
    expect(await text('a<style>h</style\u200b>b')).toBe('a h b');
    expect(await text('a<scripts>b</scripts><script-x>hidden</script>c')).toBe('a b c');
    expect(await text('<script>hidden</scripts>hidden</script x>hidden</script>z')).toBe('z');
    expect(await text('a<script></script>b')).toBe('a b');
    // Unclosed, nested and repeated blocks: the first closing tag ends the element, an unclosed one only loses its tag.
    expect(await text('a<script>shown')).toBe('a shown');
    expect(await text('a<script>1<script>2</script>3</script>b<style>x</style>c')).toBe('a 3 b c');
    expect(await text('a<style>shown<script>hidden</script>b')).toBe('a shown b');
    expect(await text('<template><!-- </template> --></template>z')).toBe('z');
    // Tags end at the first `>`; a `<` with no `>` after it stays.
    expect(await text('a<<b>>c')).toBe('a >c');
    expect(await text('x<>y')).toBe('x y');
    expect(await text('1 < 2 > 0')).toBe('1 0');
    expect(await text('a < b')).toBe('a < b');
    expect(await text('<p>a &lt;b&gt;</p>')).toBe('a <b>');
  });

  it('reads the page text in linear time on hostile markup', async () => {
    const text = async (html: string): Promise<string> =>
      (await expectFormErrors(new Response(html, { status: 422, headers: { 'content-type': 'text/html' } }))).text;
    // 20,000 openers that never close: linear scans take a few ms, a backtracking scan takes seconds.
    for (const html of ['<script'.repeat(20_000), '<!--'.repeat(20_000), '<style>'.repeat(20_000), '</template \t'.repeat(20_000)]) {
      // CPU time of this process: a busy machine makes the clock run on, not the work grow.
      const start = process.cpuUsage();
      await text(html);
      const { user, system } = process.cpuUsage(start);
      expect((user + system) / 1000, html.slice(0, 8)).toBeLessThan(500);
    }
    expect(await text('<script'.repeat(3))).toBe('<script<script<script');
    expect(await text('<style>'.repeat(3) + 'x')).toBe('x');
  });

  it('takes a Response, and refuses an answer that is neither the page nor the JSON', async () => {
    const page = new Response('<p class="error">Too&nbsp;short &#38; plain</p><script>var hidden = "no";</script>', {
      status: 422,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    const rejection = await expectFormErrors(page, { errors: { title: 'short & plain' } });
    expect(rejection.text).toBe('Too short & plain');

    await expect(expectFormErrors(new Response('nope', { status: 422, headers: { 'content-type': 'text/plain' } }))).rejects.toThrow(
      'Expected the page rendered again (text/html) or the INVALID_FORM JSON, got text/plain',
    );
    await expect(expectFormErrors(Response.json({ code: 'OTHER' }, { status: 422 }))).rejects.toThrow('Expected the INVALID_FORM JSON, got: {"code":"OTHER"}');
    await expect(expectFormErrors(new Response('{', { status: 422, headers: { 'content-type': 'application/json' } }))).rejects.toThrow('Expected the INVALID_FORM JSON, got: {');
  });
});
