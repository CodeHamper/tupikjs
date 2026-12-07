// @ts-check
// Envio de arquivos (soltar e listar) e campo de tags. Usa field-helpers.js.

import { doc, en, t, emit, changed, setups, acceptsFile, splitTags } from './field-helpers.js';

// Envio de arquivos: soltar na área troca a seleção do input (como escolher de novo no seletor);
// arquivos fora do `accept` saem no evento tk:files-rejected. A lista mostra e remove arquivos.
/** @param {number} bytes */
const fileSize = (bytes) => {
  const mb = bytes >= 1024 * 1024;
  const n = mb ? bytes / (1024 * 1024) : Math.max(bytes / 1024, 0.1);
  return new Intl.NumberFormat(en ? 'en' : 'pt-BR', { style: 'unit', unit: mb ? 'megabyte' : 'kilobyte', maximumFractionDigits: 1 }).format(n);
};
/** @param {HTMLInputElement} input @param {File[]} files */
const setFiles = (input, files) => {
  const dt = new DataTransfer();
  for (const f of files) dt.items.add(f);
  input.files = dt.files;
  changed(input);
};
/** @param {File} file @param {string} removeLabel @param {() => void} onRemove */
const fileItem = (file, removeLabel, onRemove) => {
  const item = doc.createElement('li');
  item.className = 'file-item';
  const main = doc.createElement('div');
  main.className = 'file-item-main';
  const name = doc.createElement('span');
  name.className = 'file-item-name';
  name.textContent = file.name;
  const meta = doc.createElement('span');
  meta.className = 'file-item-meta';
  meta.textContent = fileSize(file.size);
  main.append(name, meta);
  const remove = doc.createElement('button');
  remove.type = 'button';
  remove.className = 'close';
  remove.textContent = '×';
  remove.setAttribute('aria-label', `${removeLabel} ${file.name}`);
  remove.addEventListener('click', onRemove);
  item.append(main, remove);
  return item;
};
setups.push(['[data-dropzone]', (zone) => {
  const input = zone.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) return;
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
    const all = [...(e.dataTransfer?.files ?? [])];
    const ok = all.filter((f) => acceptsFile(input.accept, f));
    const rejected = all.filter((f) => !ok.includes(f)).map((f) => f.name);
    if (rejected.length) emit(zone, 'tk:files-rejected', { names: rejected });
    if (ok.length) setFiles(input, input.multiple ? ok : ok.slice(0, 1));
  });
  const list = doc.getElementById(zone.getAttribute('data-file-list') ?? '');
  if (!list) return;
  const removeLabel = list.getAttribute('data-remove-label') ?? t('Remover', 'Remove');
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    list.replaceChildren(...files.map((file, i) => fileItem(file, removeLabel, () => {
      setFiles(input, files.filter((_, j) => j !== i));
      input.focus();
    })));
  });
}]);

// Tags: Enter ou vírgula vira chip com input hidden; Backspace no vazio tira o último.
// O chip usa data-dismiss: quem remove é o mesmo clique genérico do ui.js.
setups.push(['[data-tag-input]', (box) => {
  const field = box.querySelector('input:not([type="hidden"])');
  if (!(field instanceof HTMLInputElement)) return;
  const name = box.getAttribute('data-name') ?? 'tags';
  const maxAttr = box.getAttribute('data-max');
  const max = maxAttr !== null && Number.isFinite(Number(maxAttr)) ? Number(maxAttr) : Infinity;
  const removeLabel = box.getAttribute('data-remove-label') ?? t('Remover', 'Remove');
  const values = () => [...box.querySelectorAll('input[type="hidden"]')].map((h) => (h instanceof HTMLInputElement ? h.value : ''));
  /** @param {string} text */
  const chip = (text) => {
    const el = doc.createElement('span');
    el.className = 'chip';
    el.setAttribute('data-dismissible', '');
    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.className = 'chip-remove';
    remove.setAttribute('data-dismiss', '');
    remove.setAttribute('aria-label', `${removeLabel} ${text}`);
    const hidden = doc.createElement('input');
    hidden.type = 'hidden';
    hidden.name = name;
    hidden.value = text;
    el.append(text, remove, hidden);
    return el;
  };
  /** @param {string} raw */
  const add = (raw) => {
    const { added, rest } = splitTags(raw, values(), max);
    for (const text of added) field.before(chip(text));
    // O que não coube (limite) fica no campo: nada do que a pessoa digitou some sem aviso.
    field.value = rest;
    if (added.length) emit(box, 'tk:tags', { values: values() });
  };
  field.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // teclado de acentos/IME ainda montando a palavra
    if ((e.key === 'Enter' || e.key === ',') && field.value.trim()) {
      e.preventDefault();
      add(field.value);
    } else if (e.key === 'Backspace' && !field.value) {
      const chips = box.querySelectorAll('.chip');
      const last = chips[chips.length - 1];
      if (!last) return;
      last.remove();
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
}]);
