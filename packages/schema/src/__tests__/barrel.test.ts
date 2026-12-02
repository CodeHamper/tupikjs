import { describe, expect, it } from 'vitest';
import * as schema from '../index.js';

describe('@tupik/schema — public entry point', () => {
  it('re-exports validator, compiler and standard-schema helpers', () => {
    expect(Object.keys(schema).length).toBeGreaterThan(3);
    expect(typeof schema.ValidationError).toBe('function');
  });
});
