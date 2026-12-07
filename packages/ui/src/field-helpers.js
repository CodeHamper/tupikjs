// @ts-check
/*! Tupik UI: campos especiais (código de uso único, número com botões, faixa dupla, senha, envio de arquivos, tags). Sem dependências. */
// fields-*.js e files.js são scripts sem módulo: o build os junta, nesta ordem, dentro de uma só função,
// então estas constantes valem para todos e nada vaza para a página.

export const doc = document;
export const en = (doc.documentElement?.getAttribute?.('lang') ?? '').toLowerCase().startsWith('en');
/** @param {string} pt @param {string} eng */
export const t = (pt, eng) => (en ? eng : pt);
/** @param {Element} el @param {string} type @param {unknown} [detail] */
export const emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
/** @param {HTMLInputElement} input */
export const changed = (input) => {
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
};

/** Cada componente: seletor e a função que o liga. Preenchido por fields.js e files.js. */
/** @type {Array<[string, (el: HTMLElement) => void]>} */
export const setups = [];
/**
 * Liga um componente uma vez só. A marca fica no HTML, então carregar o script duas vezes
 * ou inserir o componente depois (SPA, htmx, ilhas) não duplica casas nem ouvintes.
 * @param {HTMLElement} el @param {(el: HTMLElement) => void} fn
 */
export const setupOnce = (el, fn) => {
  if (el.hasAttribute('data-tk-ready')) return;
  el.setAttribute('data-tk-ready', '');
  fn(el);
};

// ---------------------------------------------------------------- regras puras (testadas sem DOM)

/** Código de uso único: só dígitos (ou sem espaços) e no máximo `length` caracteres. */
/** @param {string} value @param {boolean} numeric @param {number} length */
export const cleanCode = (value, numeric, length) => (numeric ? value.replace(/\D/g, '') : value.replace(/\s/g, '')).slice(0, length);

/**
 * Próximo valor do número com botões quando stepUp/stepDown não servem (step="any", type="text").
 * @param {{ value: string, min: string, max: string, step: string }} input @param {number} dir
 */
export const steppedValue = (input, dir) => {
  const step = Number(input.step) > 0 ? Number(input.step) : 1;
  let next = (Number(input.value) || 0) + dir * step;
  if (input.min !== '' && Number.isFinite(Number(input.min))) next = Math.max(next, Number(input.min));
  if (input.max !== '' && Number.isFinite(Number(input.max))) next = Math.min(next, Number(input.max));
  return String(Number(next.toFixed(10)));
};

/** O arquivo passa no `accept` do input? Extensões (.pdf), tipos (image/png) e famílias (image/*). */
/** @param {string} accept @param {{ name: string, type: string }} file */
export const acceptsFile = (accept, file) => {
  const rules = accept.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return !rules.length || rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
};

/**
 * Separa o texto digitado em tags novas: sem repetidas (ignora maiúsculas), até `max` no total.
 * O que não coube volta em `rest`, para continuar no campo.
 * @param {string} raw @param {readonly string[]} current @param {number} max
 */
export const splitTags = (raw, current, max) => {
  /** @type {string[]} */
  const added = [];
  /** @type {string[]} */
  const rest = [];
  const seen = new Set(current.map((v) => v.toLowerCase()));
  for (const text of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (seen.has(text.toLowerCase())) continue;
    if (current.length + added.length >= max) rest.push(text);
    else {
      added.push(text);
      seen.add(text.toLowerCase());
    }
  }
  return { added, rest: rest.join(', ') };
};
