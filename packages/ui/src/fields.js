// @ts-check
// Campos: código de uso único, número com botões, faixa dupla e senha. Usa field-helpers.js.

import { doc, en, t, emit, changed, setups, cleanCode, steppedValue } from './field-helpers.js';

// Código de uso único: um input real, invisível, sobre as casas desenhadas aqui.
// O cursor fica sempre no fim: digitar acrescenta, Backspace apaga o último.
setups.push(['[data-otp]', (box) => {
  const input = box.querySelector('.otp-input');
  if (!(input instanceof HTMLInputElement)) return;
  const length = input.maxLength > 0 ? input.maxLength : 6;
  const group = Number(box.getAttribute('data-otp-group')) || 0;
  const numeric = input.inputMode === 'numeric';
  const slots = doc.createElement('div');
  slots.className = 'otp-slots';
  slots.setAttribute('aria-hidden', 'true');
  /** @type {HTMLElement[]} */
  const cells = [];
  for (let i = 0; i < length; i++) {
    if (group && i > 0 && i % group === 0) {
      const sep = doc.createElement('span');
      sep.className = 'otp-separator';
      slots.append(sep);
    }
    const cell = doc.createElement('span');
    cell.className = 'otp-slot';
    cells.push(cell);
    slots.append(cell);
  }
  box.append(slots);
  box.classList.add('is-ready');
  const render = () => {
    const focused = doc.activeElement === input;
    cells.forEach((cell, i) => {
      cell.textContent = input.value[i] ?? '';
      cell.classList.toggle('is-active', focused && i === Math.min(input.value.length, length - 1));
    });
  };
  const toEnd = () => {
    try {
      input.setSelectionRange(input.value.length, input.value.length);
    } catch {
      /* type="number" não tem seleção: use type="text" com inputmode="numeric" */
    }
  };
  input.addEventListener('input', () => {
    const clean = cleanCode(input.value, numeric, length);
    if (clean !== input.value) input.value = clean;
    render();
    if (clean.length === length) emit(box, 'tk:otp-complete', { value: clean });
  });
  for (const type of ['focus', 'click', 'keyup']) input.addEventListener(type, () => { toEnd(); render(); });
  input.addEventListener('blur', render);
  render();
}]);

// Número com botões. No limite o botão fica aria-disabled (não disabled): o foco do teclado
// continua nele em vez de cair no <body>.
/** @param {Element} box */
const stepperParts = (box) => {
  const input = box.querySelector('input');
  const buttons = /** @type {HTMLButtonElement[]} */ ([...box.querySelectorAll('button[data-step]')]);
  return { input: input instanceof HTMLInputElement ? input : null, buttons };
};
/** @param {Element} box */
const syncStepper = (box) => {
  const { input, buttons } = stepperParts(box);
  if (!input) return;
  const value = Number(input.value);
  for (const b of buttons) {
    const up = Number(b.dataset.step) > 0;
    const limit = up ? input.max : input.min;
    const atLimit = limit !== '' && input.value !== '' && (up ? value >= Number(limit) : value <= Number(limit));
    b.setAttribute('aria-disabled', String(input.disabled || atLimit));
  }
};
/** @param {HTMLInputElement} input @param {number} dir */
const step = (input, dir) => {
  if (input.value === '') input.value = input.min || '0';
  else {
    try {
      if (dir > 0) input.stepUp();
      else input.stepDown();
    } catch {
      input.value = steppedValue(input, dir); // step="any" ou type="text"
    }
  }
  changed(input);
};
setups.push(['[data-stepper]', (box) => {
  for (const b of stepperParts(box).buttons) if (!b.hasAttribute('type')) b.type = 'button';
  syncStepper(box);
  box.addEventListener('input', () => syncStepper(box));
}]);

// Faixa dupla: os dois inputs nunca se cruzam; --from e --to pintam o trecho escolhido.
// A alça mexida por último fica por cima, para dar para puxá-la de volta quando as duas se encontram.
/** @param {HTMLInputElement} input */
const percent = (input) => {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  return max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
};
setups.push(['[data-range-dual]', (box) => {
  const [low, high] = /** @type {HTMLInputElement[]} */ ([...box.querySelectorAll('input[type="range"]')]);
  if (!low || !high) return;
  /** @param {HTMLInputElement | null} moved */
  const sync = (moved) => {
    if (Number(low.value) > Number(high.value)) {
      if (moved === high) high.value = low.value;
      else low.value = high.value;
    }
    box.style.setProperty('--from', `${percent(low)}%`);
    box.style.setProperty('--to', `${percent(high)}%`);
    const top = moved ?? (percent(low) > 50 ? low : high);
    low.style.zIndex = top === low ? '2' : '';
    high.style.zIndex = top === high ? '2' : '';
  };
  box.addEventListener('input', (e) => sync(e.target === low ? low : e.target === high ? high : null));
  sync(null);
}]);

// <output for="id"> mostra o valor de qualquer faixa, no formato numérico da página.
/** @param {HTMLInputElement} input */
const showValue = (input) => {
  if (!input.id) return;
  const text = Number(input.value).toLocaleString(en ? 'en' : 'pt-BR');
  for (const out of doc.querySelectorAll('output')) {
    if (out.htmlFor.contains(input.id)) out.textContent = text;
  }
};
setups.push(['input[type="range"]', (input) => {
  if (input instanceof HTMLInputElement) showValue(input);
}]);

// Senha: o botão ganha type="button" e um nome acessível se o HTML não trouxer.
setups.push(['[data-password-toggle]', (toggle) => {
  if (toggle instanceof HTMLButtonElement && !toggle.hasAttribute('type')) toggle.type = 'button';
  if (!toggle.hasAttribute('aria-label') && !toggle.textContent?.trim()) toggle.setAttribute('aria-label', t('Mostrar senha', 'Show password'));
  if (!toggle.hasAttribute('aria-pressed')) toggle.setAttribute('aria-pressed', 'false');
}]);

// Cliques delegados: botões do número e mostrar/ocultar senha. preventDefault impede que,
// dentro de um <form>, o clique também envie o formulário.
doc.addEventListener('click', (e) => {
  const target = e.target instanceof Element ? e.target : null;
  const button = target?.closest('button[data-step]');
  const stepper = button?.closest('[data-stepper]');
  if (button instanceof HTMLButtonElement && stepper) {
    e.preventDefault();
    const { input } = stepperParts(stepper);
    if (input && !input.disabled && button.getAttribute('aria-disabled') !== 'true') step(input, Number(button.dataset.step) > 0 ? 1 : -1);
  }
  const toggle = target?.closest('[data-password-toggle]');
  const password = toggle?.closest('.password')?.querySelector('input');
  if (toggle && password instanceof HTMLInputElement) {
    e.preventDefault();
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
  }
});
doc.addEventListener('input', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type === 'range') showValue(e.target);
});
