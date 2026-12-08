import { h } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classify, createApp, type StandardSchemaV1 } from '@tupik/core';
import { actionError, createPages, definePage, isActionError, type FormState, type PageAction } from '../index.js';

type Fields = Record<string, unknown>;

/** Form schema: every listed field is a required non-empty string. */
function formSchema(required: readonly string[]): StandardSchemaV1<unknown, Record<string, string>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'pages-test',
      validate: (value) => {
        const fields = value as Fields;
        const issues = required
          .filter((name) => typeof fields[name] !== 'string' || fields[name] === '')
          .map((name) => ({ message: `${name} is required`, path: [name] }));
        return issues.length > 0 ? { issues } : { value: fields as Record<string, string> };
      },
      jsonSchema: { output: () => ({ type: 'object', properties: Object.fromEntries(required.map((name) => [name, { type: 'string' }])) }) },
    } as StandardSchemaV1<unknown, Record<string, string>>['~standard'],
  };
}

const input = classify(formSchema(['email', 'password']), { password: 'secret' });

function showForm({ form }: { form?: FormState }) {
  return h('pre', null, JSON.stringify(form ?? null));
}

function appWith(handle: PageAction<typeof input>['handle']) {
  const page = definePage({ access: 'public', component: showForm, action: { input, handle } });
  return createApp().register(createPages({ pages: { '/pages/signup.tsx': { default: page } }, formLimit: 200 }));
}

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost/signup?next=1', {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost', ...headers },
  });
}

/** The form state the page rendered, read back from the `<pre>` the component writes. */
async function formOf(response: Response): Promise<FormState> {
  const html = await response.text();
  const json = /<pre>(.*)<\/pre>/.exec(html)?.[1] ?? 'null';
  return JSON.parse(json.replace(/&quot;/g, '"').replace(/&#34;/g, '"')) as FormState;
}

afterEach(() => vi.restoreAllMocks());

describe('page actions', () => {
  it('redirects with 303 to the same URL after a handled post', async () => {
    const handle = vi.fn();
    const response = await appWith(handle).fetch(post('email=a%40b.c&password=hunter2'));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/signup?next=1');
    expect(handle).toHaveBeenCalledWith(expect.anything(), { email: 'a@b.c', password: 'hunter2' });
  });

  it('renders the page again with 422, the errors and the values without secret fields', async () => {
    const response = await appWith(vi.fn()).fetch(post('email=&password=hunter2'));
    expect(response.status).toBe(422);
    const form = await formOf(response);
    expect(form.errors).toEqual({ email: ['email is required'] });
    expect(form.values).toEqual({ email: '' });
  });

  it('renders the errors of actionError with its status', async () => {
    const response = await appWith(() => actionError({ email: 'taken', _form: ['try again'] }, 409)).fetch(post('email=a&password=b'));
    expect(response.status).toBe(409);
    expect((await formOf(response)).errors).toEqual({ email: ['taken'], _form: ['try again'] });
    expect(isActionError(actionError({}))).toBe(true);
    expect(isActionError({})).toBe(false);
  });

  it('passes a Response from handle through', async () => {
    const response = await appWith(() => new Response('done', { status: 201 })).fetch(post('email=a&password=b'));
    expect(response.status).toBe(201);
  });

  it('refuses cross-site posts and accepts configured origins', async () => {
    const app = appWith(vi.fn());
    expect((await app.fetch(post('email=a&password=b', { origin: 'https://evil.example' }))).status).toBe(403);
    expect((await app.fetch(post('email=a&password=b', { 'sec-fetch-site': 'cross-site' }))).status).toBe(403);
    expect((await app.fetch(post('email=a&password=b', { 'sec-fetch-site': 'same-origin' }))).status).toBe(303);
    const page = definePage({ access: 'public', component: showForm, action: { input, handle: vi.fn() } });
    const proxied = createApp().register(createPages({ pages: { '/pages/signup.tsx': page }, origins: ['https://app.example'] }));
    expect((await proxied.fetch(post('email=a&password=b', { origin: 'https://app.example' }))).status).toBe(303);
  });

  it('refuses other media types and bodies over the limit', async () => {
    const app = appWith(vi.fn());
    expect((await app.fetch(post('{}', { 'content-type': 'text/plain' }))).status).toBe(415);
    expect((await app.fetch(post('email=' + 'a'.repeat(300) + '&password=b'))).status).toBe(413);
    expect((await app.fetch(post('email=a&password=b', { 'content-length': '9999' }))).status).toBe(413);
  });

  it('reads multipart bodies and repeated fields', async () => {
    const handle = vi.fn();
    const body = new FormData();
    body.append('email', 'a@b.c');
    body.append('password', 'x');
    body.append('tag', 'one');
    body.append('tag', 'two');
    body.append('tag', 'three');
    const page = definePage({ access: 'public', component: showForm, action: { input, handle } });
    const app = createApp().register(createPages({ pages: { '/pages/signup.tsx': page } }));
    const response = await app.fetch(new Request('http://localhost/signup', { method: 'POST', body, headers: { origin: 'http://localhost' } }));
    expect(response.status).toBe(303);
    expect(handle.mock.calls[0]?.[1]).toMatchObject({ tag: ['one', 'two', 'three'] });
  });

  it('uses the action access rule, defaulting to the page one', async () => {
    const handle = vi.fn();
    const page = definePage({ access: 'public', component: showForm, action: { input, handle, access: 'authenticated' } });
    const app = createApp({ authenticate: () => null }).register(createPages({ pages: { '/pages/signup.tsx': page } }));
    expect((await app.fetch(post('email=a&password=b'))).status).toBe(401);
    expect((await app.fetch(new Request('http://localhost/signup'))).status).toBe(200);
  });

  it('refuses an action without input or handle', () => {
    expect(() => definePage({ access: 'public', component: showForm, action: { handle: vi.fn() } as never })).toThrow(/input/);
  });
});

describe('page actions with a looser access than the page', () => {
  const props = formSchema(['secret']);
  const load = () => ({ secret: 'loader-secret' });
  const showSecret = ({ secret, form }: { secret?: string; form?: FormState }) => h('pre', null, JSON.stringify({ secret, form }));
  function appFor(actionAccess: 'public' | 'authenticated', handle: PageAction<typeof input>['handle'], signedIn = false) {
    const page = definePage({ access: 'authenticated', props, load, component: showSecret, action: { input, handle, access: actionAccess } });
    return createApp({ authenticate: () => (signedIn ? { id: 'u1' } : null) }).register(createPages({ pages: { '/pages/signup.tsx': page } }));
  }

  it('answers the errors of a rejected post as JSON, without running the loader', async () => {
    const invalid = await appFor('public', vi.fn()).fetch(post('email=&password=b'));
    expect(invalid.status).toBe(422);
    const body = await invalid.text();
    expect(body).not.toContain('loader-secret');
    expect(JSON.parse(body)).toEqual({ code: 'INVALID_FORM', errors: { email: ['email is required'] } });
    const refused = await appFor('public', () => actionError({ _form: ['no'] }, 409)).fetch(post('email=a&password=b'));
    expect(refused.status).toBe(409);
    expect(await refused.text()).not.toContain('loader-secret');
  });

  it('still renders the page when the action access covers the page access', async () => {
    const response = await appFor('authenticated', vi.fn(), true).fetch(post('email=&password=b'));
    expect(response.status).toBe(422);
    expect(await response.text()).toContain('loader-secret');
  });
});

describe('form fields', () => {
  it('reads fields named like Object.prototype members as plain values', async () => {
    const handle = vi.fn();
    const response = await appWith(handle).fetch(post('email=a&password=b&constructor=c&toString=t&__proto__=p'));
    expect(response.status).toBe(303);
    const fields = handle.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(fields['constructor']).toBe('c');
    expect(fields['toString']).toBe('t');
    expect(Object.getOwnPropertyDescriptor(fields, '__proto__')?.value).toBe('p');
    expect(Object.getPrototypeOf(fields)).toBe(Object.prototype);
  });
});
