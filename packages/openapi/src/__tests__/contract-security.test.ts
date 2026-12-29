import { describe, expect, it } from 'vitest';
import { buildDataMap, diffContracts, formatDataMapMarkdown, parseDataMapConfig, snapshotContract } from '../index.js';
import type { OpenApiSecurityRequirement } from '../index.js';
import { secureApp } from './fixtures.js';

const BEARER: OpenApiSecurityRequirement[] = [{ bearer: [] }];

function securityOf(
  resolve: (route: { method: string; path: string }) => OpenApiSecurityRequirement[] | undefined,
): Record<string, string[] | undefined> {
  const snapshot = snapshotContract(secureApp(), { security: resolve });
  return Object.fromEntries(snapshot.routes.map((r) => [`${r.method} ${r.path}`, r.security]));
}

describe('snapshotContract — inherited security is not "no auth"', () => {
  it('records a route that inherits the document-level security as inherited', () => {
    const security = securityOf(() => undefined);
    // `GET /notes/:id` requires auth and inherits: it is not anonymous.
    expect(security['GET /notes/:id']).toEqual(['(inherited)']);
  });

  it('records a route that states no security as [] (the generator emits security: [] too)', () => {
    const security = securityOf(() => []);
    expect(security['POST /accounts']).toEqual([]);
  });

  it('records a public route as [] even when the resolver defers, as the generator does', () => {
    // Generator: auth "none" always gets `security: []`, so the snapshot must agree.
    const security = securityOf(() => undefined);
    expect(security['POST /accounts']).toEqual([]);
  });

  it('records a public route as [] even when the resolver states a requirement, as the generator does', () => {
    const security = securityOf(() => BEARER);
    expect(security['POST /accounts']).toEqual([]);
    expect(security['GET /notes/:id']).toEqual(['bearer']);
  });

  it('reports the change when a route that inherits starts declaring bearer, and when it declares none', () => {
    const inherits = snapshotContract(secureApp(), { security: (r) => (r.method === 'GET' && r.path === '/notes/:id' ? undefined : BEARER) });
    const explicitNone = snapshotContract(secureApp(), { security: (r) => (r.method === 'GET' && r.path === '/notes/:id' ? [] : BEARER) });
    const declaredBearer = snapshotContract(secureApp(), { security: () => BEARER });
    const changed = (before: typeof inherits, after: typeof inherits) => diffContracts(before, after)
      .filter((c) => c.kind === 'security-changed')
      .map((c) => `${c.severity} ${c.method} ${c.path} (${c.detail})`);
    expect(changed(inherits, explicitNone)).toEqual(['compatible GET /notes/:id ((inherited) -> (none))']);
    expect(changed(declaredBearer, inherits)).toEqual(['breaking GET /notes/:id (bearer -> (inherited))']);
    expect(changed(inherits, inherits)).toEqual([]);
  });

  it('does not report security changes against a snapshot taken without a resolver', () => {
    const withResolver = snapshotContract(secureApp(), { security: () => BEARER });
    const withoutResolver = snapshotContract(secureApp());
    expect(diffContracts(withResolver, withoutResolver).filter((c) => c.kind === 'security-changed')).toEqual([]);
  });
});

describe('data map — config entries without a route', () => {
  it('reports a config key that matches no route (a typo would drop the annotation silently)', () => {
    const config = parseDataMapConfig({ routes: { 'POST /acounts': { purpose: 'Sign-up' } } });
    const map = buildDataMap(secureApp(), config);
    expect(map.unmatchedConfig).toEqual(['POST /acounts']);
    expect(formatDataMapMarkdown(map)).toContain('## Config entries without a route');
    expect(formatDataMapMarkdown(map)).toContain('`POST /acounts`');
  });

  it('lists nothing when every config key matches a route', () => {
    const config = parseDataMapConfig({ routes: { 'POST /accounts': { purpose: 'Sign-up' } } });
    expect(buildDataMap(secureApp(), config).unmatchedConfig).toEqual([]);
  });
});
