import { createTestApp } from './test-app.js';
import { fixtureRequest, routeKey, validatesInput } from './routes.js';
import type { InspectableApp, InspectableRoute, PrincipalRequest, RouteFixture, RouteFixtures, TestPrincipals } from './routes.js';
import type { TestApp } from './types.js';

export interface AccessTestOptions {
  /** `owner` owns the fixture records; `other` is any other signed-in principal; `anonymous` is optional. */
  readonly principals: TestPrincipals & { readonly owner: PrincipalRequest; readonly other: PrincipalRequest };
  /** Valid requests per `'METHOD /path'`; owner routes need the params of a record owned by `owner`. */
  readonly fixtures?: RouteFixtures;
  readonly baseUrl?: string;
}

export interface AccessTestCase {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** Why the case cannot run (register it with `it.skip`). */
  readonly skip?: string;
  /** Sends the request and throws when the access rule does not hold. */
  run(): Promise<void>;
}

type PrincipalName = 'anonymous' | 'owner' | 'other';

interface CaseSpec {
  readonly applies: (route: InspectableRoute) => boolean;
  readonly name: string;
  readonly as: PrincipalName;
  /** Fixture requirement: `always`, or only when the route validates input. */
  readonly needsFixture: 'always' | 'when-validated';
  readonly missingFixture: (key: string) => string;
  readonly expect: (status: number) => boolean;
  readonly expected: string;
  readonly risk: string;
}

const requiresPrincipal = (route: InspectableRoute): boolean => route.meta?.auth === 'required';
const isOwnerRoute = (route: InspectableRoute): boolean => route.meta?.access === 'owner';

/** The generated cases, in order, per route. */
const CASES: readonly CaseSpec[] = [
  {
    applies: requiresPrincipal,
    name: 'rejects an anonymous request (401)',
    as: 'anonymous',
    needsFixture: 'when-validated',
    missingFixture: (key) => `needs fixtures['${key}'] with a valid request: the request is validated before access, so a placeholder answers 400`,
    expect: (status) => status === 401,
    expected: '401',
    risk: 'the route answers without a principal',
  },
  {
    applies: isOwnerRoute,
    name: 'serves the owner',
    as: 'owner',
    needsFixture: 'always',
    missingFixture: (key) => `needs fixtures['${key}'] with the params of a record owned by principals.owner`,
    expect: (status) => status < 400,
    expected: '2xx or 3xx',
    risk: 'the fixture is not a record of principals.owner, so the BOLA case proves nothing',
  },
  {
    applies: isOwnerRoute,
    name: "hides the owner's record from another principal",
    as: 'other',
    needsFixture: 'always',
    missingFixture: (key) => `needs fixtures['${key}'] with the params of a record owned by principals.owner`,
    expect: (status) => status === 403 || status === 404,
    expected: '403 or 404',
    risk: 'another principal can read this record: BOLA',
  },
];

function buildCase(route: InspectableRoute, spec: CaseSpec, testApp: TestApp<InspectableApp>, options: AccessTestOptions): AccessTestCase {
  const key = routeKey(route);
  const fixture: RouteFixture | undefined = options.fixtures?.[key];
  const base = { name: `${key} ${spec.name}`, method: route.method, path: route.path };
  const missing = fixture === undefined && (spec.needsFixture === 'always' || validatesInput(route));
  if (missing) {
    return { ...base, skip: spec.missingFixture(key), run: async () => { throw new Error(`${base.name}: ${spec.missingFixture(key)}`); } };
  }
  return {
    ...base,
    run: async () => {
      const request = fixtureRequest(route, fixture ?? {}, options.principals[spec.as]);
      const response = await testApp.inject(request);
      if (!spec.expect(response.status)) {
        const who = spec.as === 'anonymous' ? 'without a principal' : `as principals.${spec.as}`;
        throw new Error(`${route.method} ${request.path} ${who} answered ${response.status}; expected ${spec.expected} (${spec.risk})`);
      }
    },
  };
}

/**
 * Authorization cases from the route metadata: "no principal → 401" for every
 * route that needs one, and for owner routes "the owner is served" plus
 * "another principal gets 403/404" (BOLA). Register them with your runner:
 * `for (const c of cases) (c.skip ? it.skip : it)(c.name, c.run)`.
 */
export function generateAccessTests(app: InspectableApp, options: AccessTestOptions): AccessTestCase[] {
  const testApp = createTestApp(app, options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl });
  return app.routes.flatMap((route) => CASES.filter((spec) => spec.applies(route)).map((spec) => buildCase(route, spec, testApp, options)));
}
