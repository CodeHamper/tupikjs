// @ts-check
/** Constantes e leitura segura de arrays. Sem DOM. */

export const TAU = Math.PI * 2;

/**
 * Valor de uma posição, ou o fallback (noUncheckedIndexedAccess devolve undefined).
 * @template T
 * @param {readonly T[]} list
 * @param {number} index
 * @param {T} fallback
 * @returns {T}
 */
export function at(list, index, fallback) {
  return list[index] ?? fallback;
}

/**
 * @param {number} value
 * @param {number} low
 * @param {number} high
 */
export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}
