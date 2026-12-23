import { createApp, createModule, defineErrors } from '@tupik/core';
import type { ErrorDefinition } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { auditApp, diffContracts, formatContractChanges, hasBreakingChanges, parseContractSnapshot, snapshotContract } from '../index.js';
import type { ContractSnapshot } from '../index.js';

const errors = defineErrors({
  EMAIL_TAKEN: { status: 409, title: 'This e-mail is already registered' },
  PLAN_LIMIT: { status: 402, title: 'Upgrade the plan' },
});

function app(list: readonly ErrorDefinition[]) {
  return createApp().register(createModule('/users', { access: 'public' }).post('/', { errors: list, handler: () => ({}) }));
}

const snap = (list: readonly ErrorDefinition[]): ContractSnapshot => snapshotContract(app(list));
const diff = (before: ContractSnapshot, after: ContractSnapshot): string => formatContractChanges(diffContracts(before, after));

describe('contract: declared error codes', () => {
  it('records the codes of each route with their status, sorted', () => {
    expect(snap([errors.PLAN_LIMIT, errors.EMAIL_TAKEN]).routes[0]?.errors).toEqual(['EMAIL_TAKEN:409', 'PLAN_LIMIT:402']);
    expect(snap([]).routes[0]?.errors).toEqual([]);
  });

  it('a removed code is breaking, a new one is a warning', () => {
    const both = snap([errors.EMAIL_TAKEN, errors.PLAN_LIMIT]);
    const one = snap([errors.EMAIL_TAKEN]);
    expect(diff(both, one)).toBe('BREAKING error-removed POST /users (PLAN_LIMIT (402))');
    expect(hasBreakingChanges(diffContracts(both, one))).toBe(true);
    expect(diff(one, both)).toBe('WARNING error-added POST /users (PLAN_LIMIT (402))');
    expect(hasBreakingChanges(diffContracts(one, both))).toBe(false);
  });

  it('a renamed code is a removal and an addition; another status for the same code is breaking', () => {
    const renamed = snap([{ ...errors.EMAIL_TAKEN, code: 'EMAIL_IN_USE' }]);
    expect(diff(snap([errors.EMAIL_TAKEN]), renamed)).toBe(
      'WARNING error-added POST /users (EMAIL_IN_USE (409))\nBREAKING error-removed POST /users (EMAIL_TAKEN (409))',
    );
    const moved = snap([{ ...errors.EMAIL_TAKEN, status: 422 }]);
    expect(diff(snap([errors.EMAIL_TAKEN]), moved)).toBe('BREAKING error-status-changed POST /users (EMAIL_TAKEN (409 -> 422))');
  });

  it('order, a repeated code and another title are not changes', () => {
    const before = snap([errors.EMAIL_TAKEN, errors.PLAN_LIMIT]);
    const after = snap([errors.PLAN_LIMIT, { ...errors.EMAIL_TAKEN, title: 'E-mail in use' }, { ...errors.EMAIL_TAKEN, status: 400 }]);
    expect(diff(before, after)).toBe('no changes');
  });

  it('does not compare a baseline that has no errors recorded (versions 1 and 2)', () => {
    const current = snap([errors.EMAIL_TAKEN]);
    for (const version of [1, 2] as const) {
      const { errors: _errors, ...route } = current.routes[0]!;
      const baseline = parseContractSnapshot({ version, generatedWith: 'old', routes: [route] });
      expect(diff(baseline, current)).toBe('no changes');
      expect(diff(baseline, snap([]))).toBe('no changes');
    }
  });

  it('survives a round trip through JSON and rejects a malformed list', () => {
    const current = snap([errors.EMAIL_TAKEN]);
    expect(parseContractSnapshot(JSON.parse(JSON.stringify(current)))).toEqual(current);
    expect(() => parseContractSnapshot({ version: 2, routes: [{ ...current.routes[0], errors: [409] }] })).toThrow('routes[0] is malformed');
  });

  it('reaches `tupik audit --baseline`: removed is an error, added a warning', () => {
    const findings = (before: readonly ErrorDefinition[], after: readonly ErrorDefinition[]) =>
      auditApp(app(after), { baseline: snap(before) }).findings.filter((f) => f.message.startsWith('error-')).map((f) => `${f.severity} ${f.rule}`);
    expect(findings([errors.EMAIL_TAKEN], [])).toEqual(['error breaking-change']);
    expect(findings([], [errors.EMAIL_TAKEN])).toEqual(['warning contract-warning']);
  });
});
