// @ts-check
/*! Tupik UI: envio de arquivos (soltar e listar) e campo de tags. Sem dependências. */
(() => {
  const doc = document;
  const en = (doc.documentElement.getAttribute?.('lang') ?? '').toLowerCase().startsWith('en');
  const t = (/** @type {string} */ pt, /** @type {string} */ eng) => (en ? eng : pt);
  /** @param {Element} el @param {string} type @param {unknown} [detail] */
  const emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  /** @param {HTMLInputElement} input */
  const changed = (input) => {
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  // Envio de arquivos: soltar na área preenche o input; a lista mostra e remove arquivos.
  /** @param {number} bytes */
  const size = (bytes) => {
    const mb = bytes >= 1024 * 1024;
    const n = mb ? bytes / (1024 * 1024) : Math.max(bytes / 1024, 0.1);
    return new Intl.NumberFormat(en ? 'en' : 'pt-BR', { style: 'unit', unit: mb ? 'megabyte' : 'kilobyte', maximumFractionDigits: 1 }).format(n);
  };
  /** @param {HTMLInputElement} input @param {File} file */
  const accepts = (input, file) => {
    const rules = input.accept.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    return !rules.length || rules.some((r) => (r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
  };
  /** @param {HTMLInputElement} input @param {File[]} files */
  const setFiles = (input, files) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    input.files = dt.files;
    changed(input);
  };
  for (const zone of doc.querySelectorAll('[data-dropzone]')) {
    const input = zone.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) continue;
    const list = doc.getElementById(zone.getAttribute('data-file-list') ?? '');
    const drag = (/** @type {boolean} */ on) => zone.classList.toggle('is-dragging', on);
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      drag(true);
    });
    zone.addEventListener('dragleave', (e) => {
      if (!(e instanceof DragEvent) || !(e.relatedTarget instanceof Node) || !zone.contains(e.relatedTarget)) drag(false);
    });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      drag(false);
      if (!(e instanceof DragEvent) || input.disabled) return;
      const dropped = [...(e.dataTransfer?.files ?? [])].filter((f) => accepts(input, f));
      if (dropped.length) setFiles(input, input.multiple ? dropped : dropped.slice(0, 1));
    });
    if (!list) continue;
    const removeLabel = list.getAttribute('data-remove-label') ?? t('Remover', 'Remove');
    input.addEventListener('change', () => {
      const files = [...(input.files ?? [])];
      list.replaceChildren(
        ...files.map((file, i) => {
          const item = doc.createElement('li');
          item.className = 'file-item';
          const main = doc.createElement('div');
          main.className = 'file-item-main';
          const name = doc.createElement('span');
          name.className = 'file-item-name';
          name.textContent = file.name;
          const meta = doc.createElement('span');
          meta.className = 'file-item-meta';
          meta.textContent = size(file.size);
          main.append(name, meta);
          const remove = doc.createElement('button');
          remove.type = 'button';
          remove.className = 'close';
          remove.textContent = '×';
          remove.setAttribute('aria-label', `${removeLabel} ${file.name}`);
          remove.addEventListener('click', () => {
            setFiles(input, files.filter((_, j) => j !== i));
            input.focus();
          });
          item.append(main, remove);
          return item;
        }),
      );
    });
  }

  // Tags: Enter ou vírgula vira chip com input hidden; Backspace no vazio tira o último.
  // O chip usa data-dismiss: quem remove é o mesmo clique genérico do ui.js.
  for (const box of doc.querySelectorAll('[data-tag-input]')) {
    const field = box.querySelector('input:not([type="hidden"])');
    if (!(field instanceof HTMLInputElement)) continue;
    const name = box.getAttribute('data-name') ?? 'tags';
    const max = Number(box.getAttribute('data-max')) || Infinity;
    const removeLabel = box.getAttribute('data-remove-label') ?? t('Remover', 'Remove');
    const values = () => [...box.querySelectorAll('input[type="hidden"]')].map((h) => (h instanceof HTMLInputElement ? h.value : ''));
    /** @param {string} raw */
    const add = (raw) => {
      for (const text of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
        const current = values();
        if (current.length >= max || current.some((v) => v.toLowerCase() === text.toLowerCase())) continue;
        const chip = doc.createElement('span');
        chip.className = 'chip';
        chip.setAttribute('data-dismissible', '');
        const remove = doc.createElement('button');
        remove.type = 'button';
        remove.className = 'chip-remove';
        remove.setAttribute('data-dismiss', '');
        remove.setAttribute('aria-label', `${removeLabel} ${text}`);
        const hidden = doc.createElement('input');
        hidden.type = 'hidden';
        hidden.name = name;
        hidden.value = text;
        chip.append(text, remove, hidden);
        field.before(chip);
        emit(box, 'tk:tags', { values: values() });
      }
      field.value = '';
    };
    field.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ',') && field.value.trim()) {
        e.preventDefault();
        add(field.value);
      } else if (e.key === 'Backspace' && !field.value) {
        const chips = box.querySelectorAll('.chip');
        chips[chips.length - 1]?.remove();
        emit(box, 'tk:tags', { values: values() });
      }
    });
    field.addEventListener('input', () => {
      if (field.value.includes(',')) add(field.value);
    });
    field.addEventListener('blur', () => add(field.value));
    box.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('.chip-remove')) {
        // Depois do clique genérico remover o chip: avisa e devolve o foco ao campo.
        setTimeout(() => {
          emit(box, 'tk:tags', { values: values() });
          field.focus();
        });
      } else if (!target?.closest('.chip')) field.focus();
    });
  }
})();
