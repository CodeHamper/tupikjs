import { h } from 'preact';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { classify, createApp, type StandardSchemaV1 } from '@tupik/core';
import { actionError, createPages, definePage, type FormState, type PageAction } from '../index.js';

type Fields = Record<string, unknown>;

/** Form schema: every listed field is a required non-empty string. */
function formSchema<TName extends string>(required: readonly TName[]): StandardSchemaV1<unknown, Record<TName, string>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'pages-test',
      validate: (value) => {
        const fields = value as Fields;
        const issues = required
          .filter((name) => typeof fields[name] !== 'string' || fields[name] === '')
          .map((name) => ({ message: `${name} is required`, path: [name] }));
        return issues.length > 0 ? { issues } : { value: fields as Record<TName, string> };
      },
      jsonSchema: { output: () => ({ type: 'object', properties: Object.fromEntries(required.map((name) => [name, { type: 'string' }])) }) },
    } as StandardSchemaV1<unknown, Record<TName, string>>['~standard'],
  };
}

const saveInput = classify(formSchema(['title', 'token']), { token: 'secret' });
const removeInput = formSchema(['id']);

function showForm({ form }: { form?: FormState }) {
  return h('pre', null, JSON.stringify(form ?? null));
}

function post(url: string, body: string, headers: Record<string, string> = {}): Request {
  return new Request('http://localhost' + url, {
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

function appOf(page: unknown, options: { authenticate?: () => { id: string } | null } = {}) {
  const pages = createPages({ pages: { '/pages/notes.tsx': { default: page } } });
  return createApp(options.authenticate === undefined ? {} : { authenticate: options.authenticate }).register(pages);
}

afterEach(() => vi.restoreAllMocks());

describe('named page actions', () => {
  function notes(save: PageAction<typeof saveInput>['handle'], remove: PageAction<typeof removeInput>['handle']) {
    return definePage({
      access: 'public',
      component: showForm,
      actions: { save: { input: saveInput, handle: save }, remove: { input: removeInput, handle: remove } },
    });
  }

  it('dispatches a post to the action named by ?action=', async () => {
    const save = vi.fn();
    const remove = vi.fn();
    const app = appOf(notes(save, remove));
    const removed = await app.fetch(post('/notes?action=remove', 'id=7'));
    expect(removed.status).toBe(303);
    expect(remove).toHaveBeenCalledWith(expect.anything(), { id: '7' });
    expect(save).not.toHaveBeenCalled();
    const saved = await app.fetch(post('/notes?action=save', 'title=a&token=t'));
    expect(saved.status).toBe(303);
    expect(save).toHaveBeenCalledWith(expect.anything(), { title: 'a', token: 't' });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('redirects a handled post back to the page without the action parameter', async () => {
    const app = appOf(notes(vi.fn(), vi.fn()));
    const response = await app.fetch(post('/notes?tab=2&action=remove&next=1', 'id=7'));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/notes?tab=2&next=1');
    expect((await app.fetch(post('/notes?action=remove', 'id=7'))).headers.get('location')).toBe('/notes');
  });

  it('validates with the input of the named action and tells the page which one was rejected', async () => {
    const save = vi.fn();
    const response = await appOf(notes(save, vi.fn())).fetch(post('/notes?action=save', 'title=&token=t'));
    expect(response.status).toBe(422);
    const form = await formOf(response);
    expect(form.action).toBe('save');
    expect(form.errors).toEqual({ title: ['title is required'] });
    // `token` is secret in the input of `save`: it is never echoed.
    expect(form.values).toEqual({ title: '' });
    expect(save).not.toHaveBeenCalled();
  });

  it('renders the errors of actionError from a named action with its status', async () => {
    const app = appOf(notes(vi.fn(), () => actionError({ id: 'in use' }, 409)));
    const response = await app.fetch(post('/notes?action=remove', 'id=7'));
    expect(response.status).toBe(409);
    const form = await formOf(response);
    expect(form.action).toBe('remove');
    expect(form.errors).toEqual({ id: ['in use'] });
  });

  it('passes a Response from a named action through', async () => {
    const app = appOf(notes(vi.fn(), () => new Response('gone', { status: 201 })));
    const response = await app.fetch(post('/notes?action=remove', 'id=7'));
    expect(response.status).toBe(201);
    expect(await response.text()).toBe('gone');
  });

  it('answers 404 UNKNOWN_ACTION for a name the page does not declare, before reading the body', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const save = vi.fn();
    const remove = vi.fn();
    const app = appOf(notes(save, remove));
    for (const name of ['nope', 'constructor', '__proto__', 'toString', '']) {
      const response = await app.fetch(post('/notes?action=' + name, 'id=7'));
      expect(response.status, name).toBe(404);
      expect(await response.json(), name).toMatchObject({ code: 'UNKNOWN_ACTION' });
    }
    expect(save).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it('answers 404 UNKNOWN_ACTION for a post without ?action= when the page has no default action', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await appOf(notes(vi.fn(), vi.fn())).fetch(post('/notes', 'id=7'));
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: 'UNKNOWN_ACTION' });
  });

  it('refuses a repeated ?action= instead of guessing one', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const remove = vi.fn();
    const response = await appOf(notes(vi.fn(), remove)).fetch(post('/notes?action=save&action=remove', 'id=7'));
    expect(response.status).toBe(404);
    expect(remove).not.toHaveBeenCalled();
  });

  it('keeps the same-origin check ahead of the dispatch', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const remove = vi.fn();
    const response = await appOf(notes(vi.fn(), remove)).fetch(post('/notes?action=remove', 'id=7', { origin: 'https://evil.example' }));
    expect(response.status).toBe(403);
    expect(remove).not.toHaveBeenCalled();
  });

  it('serves the default `action` without ?action= next to the named ones', async () => {
    const main = vi.fn();
    const remove = vi.fn();
    const page = definePage({
      access: 'public',
      component: showForm,
      action: { input: saveInput, handle: main },
      actions: { remove: { input: removeInput, handle: remove } },
    });
    const app = appOf(page);
    const plain = await app.fetch(post('/notes?next=1', 'title=a&token=t'));
    expect(plain.status).toBe(303);
    expect(plain.headers.get('location')).toBe('/notes?next=1');
    expect(main).toHaveBeenCalledTimes(1);
    expect((await app.fetch(post('/notes?action=remove', 'id=7'))).status).toBe(303);
    expect(remove).toHaveBeenCalledTimes(1);
    const rejected = await formOf(await app.fetch(post('/notes', 'title=&token=t')));
    expect(rejected).not.toHaveProperty('action');
  });

  it('infers the input of each named action', () => {
    definePage({
      access: 'public',
      component: showForm,
      actions: {
        save: {
          input: saveInput,
          handle: (_ctx, fields) => {
            expectTypeOf(fields).toEqualTypeOf<Record<'title' | 'token', string>>();
          },
        },
        remove: {
          input: removeInput,
          handle: (_ctx, fields) => {
            expectTypeOf(fields).toEqualTypeOf<Record<'id', string>>();
          },
        },
      },
    });
  });
});

describe('a page with only `action`', () => {
  it('ignores ?action=: the single action still takes the post and the URL is kept', async () => {
    const handle = vi.fn();
    const page = definePage({ access: 'public', component: showForm, action: { input: removeInput, handle } });
    const response = await appOf(page).fetch(post('/notes?action=anything&next=1', 'id=7'));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/notes?action=anything&next=1');
    expect(handle).toHaveBeenCalledTimes(1);
    const rejected = await formOf(await appOf(page).fetch(post('/notes?action=anything', 'id=')));
    expect(rejected).toEqual({ errors: { id: ['id is required'] }, values: { id: '' } });
  });
});

describe('named actions and access', () => {
  it('uses the access the named actions share, instead of the page one', async () => {
    const remove = vi.fn();
    const page = definePage({
      access: 'public',
      component: showForm,
      actions: {
        save: { input: saveInput, access: 'authenticated', handle: vi.fn() },
        remove: { input: removeInput, access: 'authenticated', handle: remove },
      },
    });
    const anonymous = appOf(page, { authenticate: () => null });
    expect((await anonymous.fetch(post('/notes?action=remove', 'id=7'))).status).toBe(401);
    expect((await anonymous.fetch(new Request('http://localhost/notes'))).status).toBe(200);
    expect(remove).not.toHaveBeenCalled();
    const signedIn = appOf(page, { authenticate: () => ({ id: 'u1' }) });
    expect((await signedIn.fetch(post('/notes?action=remove', 'id=7'))).status).toBe(303);
  });

  it('refuses actions of one page with different access rules', () => {
    const mixed = definePage({
      access: 'public',
      component: showForm,
      actions: {
        save: { input: saveInput, handle: vi.fn() },
        remove: { input: removeInput, access: 'authenticated', handle: vi.fn() },
      },
    });
    expect(() => appOf(mixed)).toThrow(/notes\.tsx.*"remove".*access/s);
    const withDefault = definePage({
      access: 'public',
      component: showForm,
      action: { input: saveInput, access: 'authenticated', handle: vi.fn() },
      actions: { remove: { input: removeInput, handle: vi.fn() } },
    });
    expect(() => appOf(withDefault)).toThrow(/access/);
  });

  it('answers a rejected post as JSON when the shared access is looser than the page one', async () => {
    const props = formSchema(['secret']);
    const page = definePage({
      access: 'authenticated',
      props,
      load: () => ({ secret: 'loader-secret' }),
      component: ({ secret }: { secret?: string }) => h('pre', null, secret),
      actions: { remove: { input: removeInput, access: 'public', handle: vi.fn() } },
    });
    const response = await appOf(page, { authenticate: () => null }).fetch(post('/notes?action=remove', 'id='));
    expect(response.status).toBe(422);
    const body = await response.text();
    expect(body).not.toContain('loader-secret');
    expect(JSON.parse(body)).toEqual({ code: 'INVALID_FORM', errors: { id: ['id is required'] } });
  });
});

describe('definePage with `actions`', () => {
  it('refuses a malformed `actions`', () => {
    const base = { access: 'public', component: showForm } as const;
    expect(() => definePage({ ...base, actions: [] as never })).toThrow(/actions/);
    expect(() => definePage({ ...base, actions: null as never })).toThrow(/actions/);
    expect(() => definePage({ ...base, actions: {} })).toThrow(/at least one/);
    expect(() => definePage({ ...base, actions: { save: { handle: vi.fn() } as never } })).toThrow(/"save".*input/);
    expect(() => definePage({ ...base, actions: { save: vi.fn() as never } })).toThrow(/"save"/);
    expect(() => definePage({ ...base, actions: { '': { input: removeInput, handle: vi.fn() } } })).toThrow(/name/);
    expect(() => definePage({ ...base, actions: { 'a b': { input: removeInput, handle: vi.fn() } } })).toThrow(/name/);
  });
});

describe('named actions on files that share a route', () => {
  it('dispatches to the named action of the file that matches', async () => {
    const md = vi.fn();
    const bare = vi.fn();
    const pages = createPages({
      pages: {
        '/pages/docs/[slug].md.tsx': definePage({ access: 'public', component: showForm, actions: { remove: { input: removeInput, handle: md } } }),
        '/pages/docs/[slug].tsx': definePage({ access: 'public', component: showForm, actions: { remove: { input: removeInput, handle: bare } } }),
      },
    });
    const app = createApp().register(pages);
    expect((await app.fetch(post('/docs/a.md?action=remove', 'id=7'))).status).toBe(303);
    expect(md).toHaveBeenCalledTimes(1);
    expect(bare).not.toHaveBeenCalled();
  });
});
