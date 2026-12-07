// @ts-check
/*! Tupik UI: campos especiais (código de uso único, número com botões, faixa dupla, senha). Sem dependências. */
(() => {
  const doc = document;
  const en = (doc.documentElement.getAttribute?.('lang') ?? '').toLowerCase().startsWith('en');
  /** @param {Element} el @param {string} type @param {unknown} [detail] */
  const emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  /** @param {HTMLInputElement} input */
  const changed = (input) => {
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  // Código de uso único: um input real, invisível, sobre as casas desenhadas aqui.
  // O cursor fica sempre no fim: digitar acrescenta, Backspace apaga o último.
  for (const box of doc.querySelectorAll('[data-otp]')) {
    const input = box.querySelector('.otp-input');
    if (!(input instanceof HTMLInputElement)) continue;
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
      const value = input.value;
      cells.forEach((cell, i) => {
        cell.textContent = value[i] ?? '';
        cell.classList.toggle('is-active', focused && i === Math.min(value.length, length - 1));
      });
    };
    const toEnd = () => input.setSelectionRange(input.value.length, input.value.length);
    input.addEventListener('input', () => {
      const clean = (numeric ? input.value.replace(/\D/g, '') : input.value.replace(/\s/g, '')).slice(0, length);
      if (clean !== input.value) input.value = clean;
      render();
      if (clean.length === length) emit(box, 'tk:otp-complete', { value: clean });
    });
    for (const type of ['focus', 'click', 'keyup']) input.addEventListener(type, () => { toEnd(); render(); });
    input.addEventListener('blur', render);
    render();
  }

  // Número com botões: stepUp/stepDown respeitam min, max e step do próprio input.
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
    const value = input.valueAsNumber;
    for (const b of buttons) {
      const up = Number(b.dataset.step) > 0;
      const limit = up ? input.max : input.min;
      b.disabled = input.disabled || (limit !== '' && !Number.isNaN(value) && (up ? value >= Number(limit) : value <= Number(limit)));
    }
  };
  for (const box of doc.querySelectorAll('[data-stepper]')) {
    syncStepper(box);
    box.addEventListener('input', () => syncStepper(box));
  }

  // Faixa dupla: os dois inputs nunca se cruzam; --from e --to pintam o trecho escolhido.
  /** @param {HTMLInputElement} input */
  const percent = (input) => {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    return max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
  };
  for (const box of doc.querySelectorAll('[data-range-dual]')) {
    const [low, high] = /** @type {HTMLInputElement[]} */ ([...box.querySelectorAll('input[type="range"]')]);
    if (!(box instanceof HTMLElement) || !low || !high) continue;
    /** @param {HTMLInputElement | null} moved */
    const sync = (moved) => {
      if (Number(low.value) > Number(high.value)) {
        if (moved === high) high.value = low.value;
        else low.value = high.value;
      }
      box.style.setProperty('--from', `${percent(low)}%`);
      box.style.setProperty('--to', `${percent(high)}%`);
      // As duas alças no fim da faixa: a de baixo fica por cima, senão não dá para puxá-la de volta.
      low.style.zIndex = percent(low) > 50 ? '2' : '';
    };
    box.addEventListener('input', (e) => sync(e.target instanceof HTMLInputElement ? e.target : null));
    sync(null);
  }

  // <output for="id"> mostra o valor de qualquer faixa, no formato numérico da página.
  /** @param {HTMLInputElement} input */
  const showValue = (input) => {
    if (!input.id) return;
    const text = Number(input.value).toLocaleString(en ? 'en' : 'pt-BR');
    for (const out of doc.querySelectorAll('output')) {
      if (out.htmlFor.contains(input.id)) out.textContent = text;
    }
  };
  for (const range of doc.querySelectorAll('input[type="range"]')) if (range instanceof HTMLInputElement) showValue(range);

  // Cliques delegados: botões do número e mostrar/ocultar senha.
  doc.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const step = target?.closest('button[data-step]');
    const stepper = step?.closest('[data-stepper]');
    if (step instanceof HTMLButtonElement && stepper) {
      const { input } = stepperParts(stepper);
      if (input && !input.disabled) {
        if (input.value === '') input.value = input.min || '0';
        else if (Number(step.dataset.step) > 0) input.stepUp();
        else input.stepDown();
        changed(input);
      }
    }
    const toggle = target?.closest('[data-password-toggle]');
    const password = toggle?.closest('.password')?.querySelector('input');
    if (toggle && password instanceof HTMLInputElement) {
      const show = password.type === 'password';
      password.type = show ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(show));
    }
  });
  doc.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') showValue(e.target);
  });
})();
