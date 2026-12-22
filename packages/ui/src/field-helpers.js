// @ts-check
/*! Tupik UI: campos especiais (código de uso único, número com botões, faixa dupla, senha, data, envio de arquivos, tags) e componentes de aplicação (paleta de comandos, árvore, painéis, carrossel). Sem dependências. */
// Os outros arquivos desta pasta (menos o ui.js) são scripts sem módulo: o build os junta, nesta ordem, dentro de uma só função,
// então estas constantes valem para todos e nada vaza para a página.

export const doc = document;
export const en = (doc.documentElement?.getAttribute?.('lang') ?? '').toLowerCase().startsWith('en');
/** @param {string} pt @param {string} eng */
export const t = (pt, eng) => (en ? eng : pt);
/** O idioma escrito mais perto do elemento, para datas e rótulos criados pelo script. */
/** @param {Element} el */
export const langOf = (el) => el.closest('[lang]')?.getAttribute('lang') || 'pt-BR';
/** @param {Element} el @param {string} pt @param {string} eng */
export const say = (el, pt, eng) => (langOf(el).toLowerCase().startsWith('en') ? eng : pt);
/** Cria um elemento com atributos. */
/** @param {string} tag @param {Record<string, string>} [attrs] */
export const make = (tag, attrs = {}) => {
  const el = doc.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
};
let idSeq = 0;
/** O id do elemento; sem um, cria. */
/** @param {Element} el */
export const idOf = (el) => (el.id ||= `tk-${++idSeq}`);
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

// Datas: sempre texto AAAA-MM-DD e contas em UTC, para o horário de verão não pular nem repetir um dia.

/** @param {string} iso */
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
/** @param {Date} date */
const isoOf = (date) => date.toISOString().slice(0, 10);

/** Soma dias a uma data. */
/** @param {string} iso @param {number} days */
export const addDays = (iso, days) => {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return isoOf(date);
};

/** Soma meses; o dia que não existe no destino vira o último do mês (31/01 + 1 = 28/02). */
/** @param {string} iso @param {number} months */
export const addMonths = (iso, months) => {
  const date = utc(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return isoOf(date);
};

/** Dia da semana (0 = domingo). */
/** @param {string} iso */
export const weekday = (iso) => utc(iso).getUTCDay();

/** As semanas do mês de `iso`: sete casas por linha, vazias fora do mês. */
/** @param {string} iso @param {number} weekStart */
export const monthGrid = (iso, weekStart) => {
  const month = iso.slice(0, 7);
  let day = addDays(`${month}-01`, -((weekday(`${month}-01`) - weekStart + 7) % 7));
  /** @type {string[][]} */
  const weeks = [];
  do {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((d) => (d.startsWith(month) ? d : '')));
    day = addDays(day, 7);
  } while (day.startsWith(month));
  return weeks;
};

/** Prende a data entre o mínimo e o máximo (vazios não limitam). */
/** @param {string} iso @param {string} min @param {string} max */
export const clampDate = (iso, min, max) => (min && iso < min ? min : max && iso > max ? max : iso);

/** Texto para busca: sem acentos nem maiúsculas. */
/** @param {string} text */
export const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Todas as palavras digitadas aparecem no texto, em qualquer ordem. */
/** @param {string} query @param {string} text */
export const matchesQuery = (query, text) => {
  const target = fold(text);
  return fold(query).split(/\s+/).every((word) => target.includes(word));
};

/**
 * Lê um atalho ("mod+k", "alt+shift+n"). Sem Ctrl/Cmd nem Alt não há atalho: uma tecla só dispara
 * sem querer para quem usa voz ou digita (WCAG 2.1.4).
 * @param {string} text
 */
export const parseHotkey = (text) => {
  const keys = text.toLowerCase().split('+').map((k) => k.trim());
  const key = keys.pop() ?? '';
  const hotkey = { key, mod: keys.includes('mod'), alt: keys.includes('alt'), shift: keys.includes('shift') };
  return key && (hotkey.mod || hotkey.alt) ? hotkey : null;
};
