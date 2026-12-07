// @ts-check
// Tipos do script (só JSDoc, não entra no dist/motion.js): o núcleo e as extensões importam daqui.

/**
 * O que o init() entrega a cada extensão registrada com TupikMotion.use().
 * @typedef {object} MotionContext
 * @property {ParentNode} root raiz passada ao init()
 * @property {boolean} reduced prefers-reduced-motion: reduce
 * @property {boolean} finePointer (hover: hover) and (pointer: fine)
 * @property {(cb: (now: number) => void) => void} schedule quadro que o destroy() cancela
 * @property {(el: Element, run: () => void) => void} watch roda `run` quando o elemento aparece (marca .is-visible)
 * @property {(el: Element, latin?: boolean) => (value: number) => string} countFormatter texto com data-count-prefix/-suffix/-decimals
 *   e o idioma; `latin` força os algarismos 0 a 9 (o odômetro só tem rodas latinas)
 * @property {Array<() => void>} cleanups o destroy() roda cada uma
 */
/** @typedef {{ destroy: () => void }} MotionHandle */
/**
 * O globalThis.TupikMotion. magnetOffset e odometerCells chegam com as extensões.
 * @typedef {object} MotionApi
 * @property {(root?: ParentNode) => MotionHandle} init
 * @property {MotionHandle | null} auto handle da inicialização automática (null até ela rodar)
 * @property {(plugin: (ctx: MotionContext) => void) => void} use
 * @property {(value: number, locale: string | undefined, decimals?: number, latin?: boolean) => string} formatCount
 * @property {(progress: number, target: number) => number} countAt
 * @property {(value: string | null, fallback: number) => number} readNonNegative
 * @property {(value: string | null, fallback: number) => number} readMs mesmo que readNonNegative (nome antigo)
 * @property {(text: string) => string[]} splitWords
 * @property {(parent: any) => number} prepareStagger
 * @property {(rect: { left: number, top: number, width: number, height: number }, x: number, y: number, strength: number, max: number) => { x: number, y: number }} [magnetOffset]
 * @property {(text: string) => Array<{ digit: number } | { char: string }>} [odometerCells]
 */

export {};
