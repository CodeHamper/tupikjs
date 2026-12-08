import type { Argon2Params, VerifyLimits } from './types.js';

/**
 * Default ceilings for the costs read from a stored PHC string. They cover the
 * defaults of common Argon2 libraries (64 MiB, t=3 or 4, p=4) with room to spare,
 * while a hostile or corrupted hash cannot ask for 1 GiB or billions of passes.
 */
const DEFAULT_LIMITS: ReadonlyArray<readonly [cost: keyof Argon2Params, option: keyof VerifyLimits, max: number]> = [
  ['memoryCost', 'maxMemoryCost', 262_144],
  ['timeCost', 'maxTimeCost', 10],
  ['parallelism', 'maxParallelism', 16],
];

/** Throws `RangeError` when a stored cost exceeds its limit, before any hashing. */
export function checkStoredCosts(params: Argon2Params, limits: VerifyLimits): void {
  for (const [cost, option, fallback] of DEFAULT_LIMITS) {
    const max = limits[option] ?? fallback;
    if (params[cost] > max) {
      throw new RangeError(`@tupik/password: stored ${cost} ${params[cost]} exceeds ${option} (${max})`);
    }
  }
}
