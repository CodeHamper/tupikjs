import { describe, expect, it } from 'vitest';
import { classify, createApp, createModule } from '@tupik/core';
import { diffContracts, parseContractSnapshot, snapshotContract } from '../index.js';
import { fakeSchema, secureApp, typedSchema } from './fixtures.js';

function changes(before: ReturnType<typeof snapshotContract>, after: ReturnType<typeof snapshotContract>): string[] {
  return diffContracts(before, after).map((c) => `${c.severity} ${c.kind} ${c.method} ${c.path}${c.detail === undefined ? '' : ` (${c.detail})`}`);
}

describe('snapshotContract — facts read from route meta', () => {
  it('records access, auth and data classes of each route', () => {
    const snapshot = snapshotContract(secureApp());
    const post = snapshot.routes.find((r) => r.method === 'POST');
    expect(post).toMatchObject({ access: 'public', auth: 'none', dataClasses: ['body.email:pii', 'body.password:secret', 'response.201.email:pii', 'response.201.profile.diagnosis:health', 'response.201.tokens.value:secret'] });
    expect(snapshot.routes.find((r) => r.path === '/feed')).toMatchObject({ access: 'public', auth: 'optional' });
    expect(snapshot.routes.find((r) => r.path === '/notes/:id' && r.method === 'GET')).toMatchObject({ access: 'owner', auth: 'required' });
  });

  it('records required body fields when the body schema has a JSON Schema', () => {
    const post = snapshotContract(secureApp()).routes.find((r) => r.method === 'POST');
    expect(post?.requiredBody).toEqual(['email', 'password']);
  });

  it('round-trips the new fields through parseContractSnapshot', () => {
    const snapshot = snapshotContract(secureApp());
    expect(parseContractSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual({ ...snapshot });
    const bad = { version: 1, routes: [{ ...snapshot.routes[0], access: 'everyone' }] };
    expect(() => parseContractSnapshot(bad)).toThrow('routes[0]');
  });
});

describe('diffContracts — access, data classes and required fields', () => {
  const body = (required: string[]) => typedSchema<{ name: string; email: string }>({
    type: 'object', properties: { name: { type: 'string' }, email: { type: 'string' } }, required,
  });

  function app(access: 'public' | 'authenticated', required: string[], classes: Record<string, 'pii' | 'health'> = {}) {
    const response = classify(typedSchema<{ name: string; email: string }>(), classes);
    return createApp({ authenticate: () => null }).register(createModule('/users').post('/', {
      access, schema: { body: body(required), response: { 200: response } }, handler: () => ({}),
    }));
  }

  it('flags auth getting stricter as breaking and looser as a warning', () => {
    expect(changes(snapshotContract(app('public', [])), snapshotContract(app('authenticated', [])))).toEqual([
      'breaking access-changed POST /users (public/none -> authenticated/required)',
    ]);
    expect(changes(snapshotContract(app('authenticated', [])), snapshotContract(app('public', [])))).toEqual([
      'warning access-changed POST /users (authenticated/required -> public/none)',
    ]);
  });

  it('flags a new required body field as breaking', () => {
    expect(changes(snapshotContract(app('public', ['name'])), snapshotContract(app('public', ['name', 'email'])))).toEqual([
      'breaking required-field-added POST /users (body.email)',
    ]);
    expect(changes(snapshotContract(app('public', ['name', 'email'])), snapshotContract(app('public', ['name'])))).toEqual([
      'compatible required-field-removed POST /users (body.email)',
    ]);
  });

  it('flags a newly exposed sensitive field as a warning', () => {
    expect(changes(snapshotContract(app('public', [])), snapshotContract(app('public', [], { email: 'pii' })))).toEqual([
      'warning data-class-added POST /users (response.200.email:pii)',
    ]);
    expect(changes(snapshotContract(app('public', [], { email: 'pii' })), snapshotContract(app('public', [])))).toEqual([
      'compatible data-class-removed POST /users (response.200.email:pii)',
    ]);
  });

  it('ignores meta-derived facts missing from an older baseline', () => {
    const legacy = { routes: [{ method: 'POST', path: '/users', schema: { body: fakeSchema(), response: { 200: fakeSchema() } } }] };
    expect(diffContracts(snapshotContract(legacy), snapshotContract(app('authenticated', ['name'], { email: 'pii' })))).toEqual([]);
  });
});
