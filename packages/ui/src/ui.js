// @ts-check
/*! Tupik UI: comportamentos opcionais | MIT */
// Abas, modal, menus, tema, dispensar, copiar, campo de escrita e erros de formulário. Entradas e movimento vivem no
// @tupik/ui-motion (data-motion). Sem dependências.
(() => {
  const doc = document;
  const root = doc.documentElement;
  root.classList.add('tk-js');

  // Storage pode estar bloqueado (iframe sandbox, cookies desligados): ler e gravar nunca derruba o resto.
  /** @param {string} key @returns {string | null} */
  const load = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  /** @param {string} key @param {string} value */
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* sem storage: a escolha vale só para esta página */
    }
  };

  let idSeq = 0;
  /** O id do elemento; sem um, cria. */
  /** @param {Element} el */
  const idOf = (el) => (el.id ||= `tk-ui-${++idSeq}`);

  // Tema: <button data-theme-toggle> alterna claro/escuro e lembra a escolha. Um valor salvo que não é um tema é
  // ignorado: a página fica com o data-theme que o HTML já tem.
  const KEY = 'tupik-theme';
  const saved = load(KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'auto') root.dataset.theme = saved;
  const isDark = () =>
    root.dataset.theme === 'dark' ||
    (root.dataset.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  // O botão de tema diz se o escuro está ligado.
  const syncThemeToggles = () => {
    for (const btn of doc.querySelectorAll('[data-theme-toggle]')) btn.setAttribute('aria-pressed', String(isDark()));
  };
  syncThemeToggles();

  // Abas: [data-tabs] com [role=tab][aria-controls] e [role=tabpanel].
  // Lista com data-controlled: quem renderiza a árvore (React, Preact) cuida do estado e o script não toca nela.
  /** @param {Element} tab */
  const tabListOf = (tab) => {
    const list = tab.closest('[role="tablist"]');
    return list?.hasAttribute('data-controlled') ? null : list;
  };
  /** @param {HTMLElement} tab @param {boolean} focus */
  const selectTab = (tab, focus) => {
    const list = tabListOf(tab);
    if (!list) return;
    for (const t of /** @type {NodeListOf<HTMLElement>} */ (list.querySelectorAll('[role="tab"]'))) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = doc.getElementById(t.getAttribute('aria-controls') ?? '');
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
  };
  for (const list of doc.querySelectorAll('[role="tablist"]')) {
    const current = list.querySelector('[aria-selected="true"]') || list.querySelector('[role="tab"]');
    if (current instanceof HTMLElement) selectTab(current, false);
  }
  /** Setas, Home e End numa aba. Chamado pelo ouvinte do documento: vale também para abas inseridas depois. */
  /** @param {KeyboardEvent} e @param {Element} tab */
  const moveTab = (e, tab) => {
    const list = tabListOf(tab);
    if (!list) return;
    const tabs = /** @type {HTMLElement[]} */ ([...list.querySelectorAll('[role="tab"]')]);
    const i = tabs.findIndex((other) => other === tab);
    const vertical = list.getAttribute('aria-orientation') === 'vertical';
    /** @type {Record<string, number>} */
    const moves = { [vertical ? 'ArrowDown' : 'ArrowRight']: i + 1, [vertical ? 'ArrowUp' : 'ArrowLeft']: i - 1, Home: 0, End: tabs.length - 1 };
    const next = moves[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    if (target) selectTab(target, true);
  };

  // Menu: [data-menu] com botão [data-menu-button] e painel [role="menu"].
  // Sem JS o painel fica visível e acionável; ao carregar, o ui.js o fecha.
  /** @param {Element} container @returns {HTMLElement | null} */
  const menuButtonOf = (container) => {
    const btn = container.querySelector('[data-menu-button]');
    return btn instanceof HTMLElement ? btn : null;
  };
  /** @param {Element} container @returns {HTMLElement | null} */
  const menuPanelOf = (container) => {
    const panel = container.querySelector('[role="menu"]');
    return panel instanceof HTMLElement ? panel : null;
  };
  /** @param {HTMLElement} panel @returns {HTMLElement[]} */
  const menuItemsOf = (panel) =>
    /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('[role="menuitem"]')]).filter(
      (item) => item instanceof HTMLElement && item.getAttribute('aria-disabled') !== 'true',
    );
  /** @param {HTMLElement} container @param {boolean} open */
  const setMenuOpen = (container, open) => {
    menuButtonOf(container)?.setAttribute('aria-expanded', String(open));
    const panel = menuPanelOf(container);
    if (panel) panel.hidden = !open;
    if (open) closeMenus(doc, container);
  };
  /** Fecha os menus abertos dentro de `scope`, menos `except`; diz se fechou algum. */
  /** @param {ParentNode} scope @param {Element | null} [except] */
  const closeMenus = (scope, except) => {
    let closed = false;
    for (const box of scope.querySelectorAll('[data-menu]')) {
      if (box instanceof HTMLElement && box !== except && menuButtonOf(box)?.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(box, false);
        closed = true;
      }
    }
    return closed;
  };
  /** @param {HTMLElement} container @param {number} index */
  const focusMenuItem = (container, index) => {
    const panel = menuPanelOf(container);
    if (!panel) return;
    const items = menuItemsOf(panel);
    if (!items.length) return;
    const i = (index + items.length) % items.length;
    items.forEach((item, idx) => {
      item.tabIndex = idx === i ? 0 : -1;
    });
    items[i]?.focus();
  };
  // Normalização preguiçosa: menu/combobox inseridos depois do carregamento são
  // normalizados na primeira interação delegada (mesma lógica do carregamento),
  // uma única vez por contêiner.
  /** @type {WeakSet<Element>} */
  const normalizedMenus = new WeakSet();
  /** @type {WeakSet<Element>} */
  const normalizedCombos = new WeakSet();
  /** @param {Element} container */
  const initMenu = (container) => {
    if (normalizedMenus.has(container)) return;
    normalizedMenus.add(container);
    const btn = menuButtonOf(container);
    const panel = menuPanelOf(container);
    if (btn && btn.getAttribute('aria-haspopup') === null) btn.setAttribute('aria-haspopup', 'menu');
    const authoredOpen = btn?.getAttribute('aria-expanded') === 'true' && panel !== null;
    if (panel) panel.hidden = !authoredOpen;
    btn?.setAttribute('aria-expanded', String(authoredOpen));
    if (panel) {
      // Desabilitados também entram no roving: <button>/<a> são focáveis por
      // padrão, então só o filtro de navegação os deixaria tabbable com tabindex 0.
      const first = menuItemsOf(panel)[0];
      for (const item of /** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll('[role="menuitem"]'))) item.tabIndex = item === first ? 0 : -1;
    }
  };
  for (const container of doc.querySelectorAll('[data-menu]')) initMenu(container);

  // Combobox: [data-combobox] com input[role="combobox"] e [role="listbox"].
  // O foco fica no input; a opção ativa vai para aria-activedescendant.
  // Sem JS a lista fica visível; ao carregar, o ui.js a fecha.
  /** @param {Element} container @returns {HTMLElement | null} */
  const comboInputOf = (container) => {
    const input = container.querySelector('input[role="combobox"]');
    return input instanceof HTMLElement ? input : null;
  };
  /** @param {Element} container @returns {HTMLElement | null} */
  const comboPanelOf = (container) => {
    const panel = container.querySelector('[role="listbox"]');
    return panel instanceof HTMLElement ? panel : null;
  };
  /** @param {HTMLElement} panel @returns {HTMLElement[]} */
  const comboOptionsOf = (panel) =>
    /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('[role="option"]')]).filter(
      (option) =>
        option instanceof HTMLElement && !option.hidden && option.getAttribute('aria-disabled') !== 'true',
    );
  /** @param {HTMLElement[]} options @param {HTMLElement | undefined} active */
  const markOption = (options, active) => {
    for (const option of options) option.setAttribute('aria-selected', String(option === active));
  };
  /** @param {HTMLElement} container @param {boolean} open */
  const setComboOpen = (container, open) => {
    const input = comboInputOf(container);
    input?.setAttribute('aria-expanded', String(open));
    const panel = comboPanelOf(container);
    if (panel) panel.hidden = !open;
    if (open) closeCombos(doc, container);
    else input?.removeAttribute('aria-activedescendant');
  };
  /** Fecha os combobox abertos dentro de `scope`, menos `except`. */
  /** @param {ParentNode} scope @param {Element | null} [except] */
  const closeCombos = (scope, except) => {
    for (const box of scope.querySelectorAll('[data-combobox]')) {
      if (box instanceof HTMLElement && box !== except && comboInputOf(box)?.getAttribute('aria-expanded') === 'true') setComboOpen(box, false);
    }
  };
  /** @param {Element} container @returns {number} */
  const comboActiveIndex = (container) => {
    const panel = comboPanelOf(container);
    if (!panel) return -1;
    return comboOptionsOf(panel).findIndex((o) => o.getAttribute('aria-selected') === 'true');
  };
  /** @param {HTMLElement} container @param {number} index */
  const activateComboOption = (container, index) => {
    const panel = comboPanelOf(container);
    const input = comboInputOf(container);
    if (!panel || !input) return;
    const options = comboOptionsOf(panel);
    if (!options.length) return;
    const i = (index + options.length) % options.length;
    const active = options[i];
    markOption(options, active);
    if (!active) return;
    input.setAttribute('aria-activedescendant', idOf(active));
    // O foco não sai do input, então o navegador não rola a lista sozinho.
    active.scrollIntoView?.({ block: 'nearest' });
  };
  /** @param {HTMLElement} container @param {HTMLElement} option */
  const selectComboOption = (container, option) => {
    const found = comboInputOf(container);
    const input = /** @type {HTMLInputElement | null} */ (found);
    const value = (option.textContent ?? '').trim();
    if (input && input.value !== value) {
      input.value = value;
      // Avisa formulários e frameworks, como faria a digitação.
      for (const type of ['input', 'change']) input.dispatchEvent?.(new Event(type, { bubbles: true }));
    }
    const panel = comboPanelOf(container);
    if (panel) markOption(comboOptionsOf(panel), option);
    setComboOpen(container, false);
  };
  /** @param {Element} container */
  const initCombo = (container) => {
    if (normalizedCombos.has(container)) return;
    normalizedCombos.add(container);
    const input = comboInputOf(container);
    const panel = comboPanelOf(container);
    const authoredOpen = input?.getAttribute('aria-expanded') === 'true' && panel !== null;
    if (panel) panel.hidden = !authoredOpen;
    input?.setAttribute('aria-expanded', String(authoredOpen));
    if (panel) markOption(comboOptionsOf(panel), comboOptionsOf(panel)[comboActiveIndex(container)]);
  };
  for (const container of doc.querySelectorAll('[data-combobox]')) initCombo(container);
  /** @param {Element} t */
  const lazyInit = (t) => {
    const menu = t.closest('[data-menu]');
    if (menu) initMenu(menu);
    const combo = t.closest('[data-combobox]');
    if (combo) initCombo(combo);
  };
  // Tab para outro campo: o foco saiu do combobox, a lista fecha.
  doc.addEventListener('focusout', (e) => {
    const box = e.target instanceof Element ? e.target.closest('[data-combobox]') : null;
    const next = /** @type {FocusEvent} */ (e).relatedTarget;
    // Sem relatedTarget (clique numa opção sem foco) a lista fica: o clique ainda escolhe.
    if (box instanceof HTMLElement && next instanceof Element && !box.contains(next)) setComboOpen(box, false);
  });

  // Toast: evento tk:toast no document com detail {message, tone?, timeoutMs?}.
  // A região [data-toast-region][aria-live="polite"] é criada se faltar;
  // timeoutMs omisso dispensa em 5000 ms e 0 não dispensa nunca.
  /** @typedef {{message?: unknown, tone?: unknown, timeoutMs?: unknown}} ToastDetail */
  const TOAST_DELAY = 100;
  // Dispensa sozinho depois de ms; para enquanto o ponteiro ou o foco estão no toast (WCAG 2.2.1).
  /** @param {HTMLElement} toast @param {number} ms */
  const dismissAfter = (toast, ms) => {
    if (!(ms > 0)) return;
    let left = Math.min(ms, 2147483647); // acima disso o setTimeout dispara na hora
    let started = Date.now();
    /** @type {ReturnType<typeof setTimeout> | 0} */
    let timer = setTimeout(() => toast.remove(), left);
    const pause = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      left -= Date.now() - started;
    };
    const resume = () => {
      if (timer) return;
      started = Date.now();
      timer = setTimeout(() => toast.remove(), Math.max(left, 1000));
    };
    toast.addEventListener?.('pointerenter', pause);
    toast.addEventListener?.('focusin', pause);
    toast.addEventListener?.('pointerleave', resume);
    toast.addEventListener?.('focusout', resume);
  };
  doc.addEventListener('tk:toast', (e) => {
    const event = /** @type {{detail?: ToastDetail}} */ (/** @type {unknown} */ (e));
    const detail = event.detail;
    if (!detail || typeof detail.message !== 'string' || !detail.message.trim()) return;
    const host = doc.body ?? root;
    const tones = /** @type {readonly string[]} */ (['success', 'danger', 'warning', 'info', 'neutral']);
    const tone =
      typeof detail.tone === 'string' && tones.includes(detail.tone) ? detail.tone : 'neutral';
    const found = doc.querySelector('[data-toast-region], .toast-region');
    let region = found instanceof HTMLElement ? found : null;
    const fresh = !region;
    region ??= doc.createElement('div');
    region.classList.add('toast-region');
    region.setAttribute('data-toast-region', '');
    if (region.getAttribute('aria-live') === null) region.setAttribute('aria-live', 'polite');
    if (fresh) host.appendChild(region);
    const toast = doc.createElement('div');
    // Sem role="status": a região já é aria-live e os dois juntos repetem o anúncio.
    toast.classList.add('toast', `toast-${tone}`);
    toast.setAttribute('data-tone', tone);
    const body = doc.createElement('p');
    body.classList.add('toast-title');
    body.textContent = detail.message.trim();
    const close = doc.createElement('button');
    close.classList.add('close');
    close.setAttribute('type', 'button');
    close.setAttribute('data-dismiss', '');
    close.setAttribute('aria-label', english() ? 'Close notification' : 'Fechar notificação');
    close.textContent = '×';
    toast.appendChild(body);
    toast.appendChild(close);
    const timeout = detail.timeoutMs;
    const ms = typeof timeout === 'number' && Number.isFinite(timeout) ? timeout : 5000;
    const show = () => {
      region?.appendChild(toast);
      dismissAfter(toast, ms);
    };
    // Região recém-criada: o leitor de tela só anuncia mudanças numa região que já existia.
    if (fresh) setTimeout(show, TOAST_DELAY);
    else show();
  });

  // Tabela ordenável: th[data-sortable] com <button data-sort>. O clique
  // alterna aria-sort no th e ordena as linhas pelo texto da célula
  // (numérico com data-sort-type="number"; texto via localeCompare pt-BR).
  const sortLocale = () => root.getAttribute?.('lang') || 'pt-BR';
  /** @param {string} text @returns {number} */
  const sortNumber = (text) => {
    const cleaned = text.trim().replace(/\s+/g, '');
    // Em inglês a vírgula separa milhar e o ponto, decimal.
    if (english()) return Number(cleaned.replace(/,/g, ''));
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
      return Number(cleaned.replace(/\./g, '').replace(',', '.'));
    }
    return Number(cleaned.replace(',', '.'));
  };
  /** @param {HTMLElement} th */
  const sortByColumn = (th) => {
    const table = th.closest('table');
    if (!table) return;
    const col = th.parentElement ? [...th.parentElement.children].indexOf(th) : -1;
    if (col < 0) return;
    const tbody = table.querySelector('tbody');
    const rows = /** @type {HTMLElement[]} */ ([
      ...(tbody ? tbody.rows : table.rows),
    ]).filter((row) => row instanceof HTMLElement && (tbody !== null || !row.querySelector('th')));
    if (!rows.length) return;
    const descending = th.getAttribute('aria-sort') === 'ascending';
    for (const other of table.querySelectorAll('th[data-sortable]')) {
      other.removeAttribute('aria-sort');
    }
    th.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
    const numeric = th.getAttribute('data-sort-type') === 'number';
    const dir = descending ? -1 : 1;
    rows.sort((a, b) => {
      const cellA = (a.children[col]?.textContent ?? '').trim();
      const cellB = (b.children[col]?.textContent ?? '').trim();
      if (numeric) {
        const na = sortNumber(cellA);
        const nb = sortNumber(cellB);
        // Célula sem número vai sempre para o fim, nos dois sentidos.
        const known = Number.isFinite(na);
        if (known !== Number.isFinite(nb)) return known ? -1 : 1;
        if (known) return dir * (na - nb);
      }
      return dir * cellA.localeCompare(cellB, sortLocale());
    });
    const host = tbody ?? rows[0]?.parentElement;
    if (host) {
      for (const row of rows) host.appendChild(row);
    }
  };

  const english = () => sortLocale().toLowerCase().startsWith('en');

  // Aviso para leitores de tela: uma região role="status" escondida, criada no primeiro uso.
  /** @type {HTMLElement | null} */
  let statusRegion = null;
  /** @param {string} message */
  const announce = (message) => {
    const fresh = !statusRegion;
    if (!statusRegion) {
      statusRegion = doc.createElement('div');
      statusRegion.classList.add('sr-only');
      statusRegion.setAttribute('role', 'status');
      statusRegion.setAttribute('data-status-region', '');
      (doc.body ?? root).appendChild(statusRegion);
    }
    const region = statusRegion;
    region.textContent = '';
    // Região recém-criada (ou recém-esvaziada): o texto entra depois, para ser anunciado como mudança.
    setTimeout(() => {
      region.textContent = message;
    }, fresh ? TOAST_DELAY : 30);
  };

  // Copiar: <button data-copy="#seletor"> copia o texto (ou o value) do elemento; data-copy-text copia um texto fixo.
  // Marca data-copied por 2 s, anuncia data-copied-label e dispara tk:copy {text}. Sem área de transferência, não faz nada.
  /** @type {WeakMap<HTMLElement, {timer: ReturnType<typeof setTimeout>, label: string | null}>} */
  const copied = new WeakMap();
  /** @param {HTMLElement} btn */
  const copyFrom = (btn) => {
    let text = btn.getAttribute('data-copy-text');
    const selector = btn.getAttribute('data-copy');
    if (text === null && selector) {
      /** @type {Element | null} */
      let source = null;
      try {
        source = doc.querySelector(selector);
      } catch {
        /* seletor inválido: nada a copiar */
      }
      const value = /** @type {{value?: unknown} | null} */ (source)?.value;
      if (source) text = typeof value === 'string' && value !== '' ? value : (source.textContent ?? '');
    }
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (text === null || typeof clipboard?.writeText !== 'function') return;
    const value = text;
    clipboard.writeText(value).then(
      () => {
        const label = btn.getAttribute('data-copied-label') ?? (english() ? 'Copied' : 'Copiado');
        const before = copied.get(btn);
        if (before) clearTimeout(before.timer);
        // Botão só de texto troca o texto; botão com ícone mantém o desenho e muda de cor pelo data-copied.
        const original = before ? before.label : btn.children.length === 0 ? btn.textContent : null;
        if (original !== null) btn.textContent = label;
        btn.setAttribute('data-copied', '');
        announce(label);
        if (typeof CustomEvent === 'function') btn.dispatchEvent?.(new CustomEvent('tk:copy', { bubbles: true, detail: { text: value } }));
        const timer = setTimeout(() => {
          btn.removeAttribute('data-copied');
          if (original !== null) btn.textContent = original;
          copied.delete(btn);
        }, 2000);
        copied.set(btn, { timer, label: original });
      },
      () => {
        /* permissão negada: o botão fica como estava */
      },
    );
  };

  // Contador de caracteres: <span class="field-count" data-count-for="id-do-campo">. O limite vem de data-max
  // (aviso, sem bloquear) ou do maxlength do campo; data-state vira "near" a partir de 90% e "over" acima do limite.
  /** @param {Element} field */
  const syncCounts = (field) => {
    const id = field.getAttribute('id');
    if (!id) return;
    for (const out of doc.querySelectorAll('[data-count-for]')) {
      if (out.getAttribute('data-count-for') !== id) continue;
      const length = String(/** @type {{value?: unknown}} */ (field).value ?? '').length;
      const max = Number(out.getAttribute('data-max') ?? field.getAttribute('maxlength') ?? 0);
      const limited = Number.isFinite(max) && max > 0;
      out.textContent = limited ? `${length}/${max}` : String(length);
      if (limited && length >= max * 0.9) out.setAttribute('data-state', length > max ? 'over' : 'near');
      else out.removeAttribute('data-state');
    }
  };
  for (const out of doc.querySelectorAll('[data-count-for]')) {
    const field = doc.getElementById(out.getAttribute('data-count-for') ?? '');
    if (field) syncCounts(field);
  }

  // Campo de escrita: o textarea de [data-composer] cresce com o texto. Onde o CSS já faz isso
  // (field-sizing: content), o script não mexe na altura.
  const fieldSizing = typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content');
  /** @param {Element} t @returns {HTMLElement | null} */
  const composerOf = (t) => {
    const box = t.tagName === 'TEXTAREA' ? t.closest('[data-composer]') : null;
    return box instanceof HTMLElement ? box : null;
  };
  doc.addEventListener('input', (e) => {
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (!t) return;
    syncCounts(t);
    if (!fieldSizing && composerOf(t)) {
      t.style.height = 'auto';
      t.style.height = `${t.scrollHeight}px`;
    }
  });

  // Dica dispensada com Esc volta a valer quando o ponteiro ou o foco sai do elemento.
  /** @param {Event} e */
  const restoreTooltip = (e) => {
    const tip = e.target instanceof Element ? e.target.closest('[data-tooltip-hidden]') : null;
    const next = /** @type {{relatedTarget?: unknown}} */ (e).relatedTarget;
    if (tip && !(next instanceof Element && tip.contains(next))) tip.removeAttribute('data-tooltip-hidden');
  };
  doc.addEventListener('pointerout', restoreTooltip);
  doc.addEventListener('focusout', restoreTooltip);

  // Foco nos modais: ao abrir, vai para um ponto útil de dentro; ao fechar, volta a quem abriu. Prender o Tab é do <dialog>.
  /** @typedef {HTMLElement | null | undefined} Focusable */
  /** Foca o primeiro elemento que aceitar: escondido, desabilitado ou inerte não recebe foco e passa a vez. */
  /** @param {Iterable<Focusable>} els */
  const focusFirst = (els) => {
    for (const el of els) {
      el?.focus();
      if (el && doc.activeElement === el) return;
    }
  };
  /**
   * Para onde o foco volta em cada modal aberto, por ordem: quem abriu; o botão do menu, se quem abriu era um item dele
   * (o menu já fechou); e, se quem abriu estava em outro modal que fechou, a volta daquele.
   * @type {WeakMap<EventTarget, Focusable[]>}
   */
  const openers = new WeakMap();
  /** Sem `opener` (undefined) o modal já estava aberto: só anota e liga o nome, sem mexer no foco. */
  /** @param {HTMLElement} dialog @param {Focusable} [opener] */
  const enterModal = (dialog, opener) => {
    const menuButton = /** @type {Focusable} */ (opener?.closest('[data-menu], details')?.querySelector('[data-menu-button], summary'));
    openers.set(dialog, [opener, menuButton, ...(openers.get(opener?.closest('dialog') ?? doc) ?? [])]);
    // O nome vem do título e a descrição do texto de apoio, sem trocar o que o autor escreveu.
    const title = dialog.querySelector('.modal-title');
    if (title && !dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) dialog.setAttribute('aria-labelledby', idOf(title));
    const description = dialog.querySelector('.modal-description');
    if (description && !dialog.hasAttribute('aria-describedby')) dialog.setAttribute('aria-describedby', idOf(description));
    if (opener === undefined) return;
    /** @param {string} selector */
    const all = (selector) => /** @type {HTMLElement[]} */ ([...dialog.querySelectorAll(selector)]);
    /** @param {Element} el */
    const isX = (el) => el.matches('.close') || /^(close|fechar)\b/i.test(el.getAttribute('aria-label') ?? '');
    const closers = all('[data-close]').filter((el) => !el.matches('.btn-primary, .btn-danger, [data-confirm], [data-danger]'));
    // Confirmação destrutiva: o foco começa em Cancelar (ou no fechar), nunca no botão principal, no de perigo ou no marcado.
    const rest = dialog.matches('[data-confirm]') || dialog.querySelector('[data-confirm], [data-danger]')
      ? [...closers.filter((el) => !isX(el)), ...closers]
      : all('a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]').filter(
          (el) =>
            !el.matches('[data-close], [tabindex="-1"]') &&
            !isX(el) &&
            // Num grupo de rádios, a vez é do marcado, se ele puder receber o foco.
            !(el.matches('[type="radio"]:not(:checked)') && all(':checked:not(:disabled)').some((on) => /** @type {HTMLInputElement} */ (on).name === /** @type {HTMLInputElement} */ (el).name)),
        );
    focusFirst([...all('[data-autofocus], [autofocus]'), ...rest, dialog]);
  };
  // showModal() chamado pelo app: o navegador põe o foco dentro do modal na hora, e este ouvinte o corrige antes
  // de a chamada voltar. Um focus() do app logo depois continua valendo.
  doc.addEventListener('focusin', (e) => {
    const dialog = /** @type {HTMLElement | null} */ (e.target instanceof Element ? e.target.closest('dialog.modal:modal') : null);
    const from = /** @type {HTMLElement | null} */ (e.relatedTarget);
    // Com o modal aberto o resto da página é inerte: foco que chega de fora de um dialog é uma reabertura, mesmo que o
    // evento close da vez anterior ainda não tenha chegado.
    if (dialog && (!openers.has(dialog) || (from && !from.closest('dialog')))) enterModal(dialog, from);
  });
  // Modal aberto antes deste script: a pessoa já pode estar nele, então o foco fica onde está.
  for (const dialog of /** @type {NodeListOf<HTMLElement>} */ (doc.querySelectorAll('dialog.modal:modal'))) enterModal(dialog);
  // Todo fechamento (Esc, fundo, data-close, close()) passa por aqui. O evento não sobe: só chega na captura.
  doc.addEventListener('close', (e) => {
    const dialog = e.target;
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    const back = openers.get(dialog);
    openers.delete(dialog);
    closeMenus(dialog);
    closeCombos(dialog);
    // O foco já está em outro lugar (outro modal, um campo que o app focou): fica lá.
    const active = doc.activeElement;
    if (!active || active === doc.body || dialog.contains(active)) focusFirst(back ?? []);
  }, true);

  // Erros de formulário: o app chama depois de validar ou de receber um 400/422. Nada aqui roda sozinho.
  /** @type {WeakMap<HTMLFormElement, (() => void)[]>} */
  const marks = new WeakMap();
  /** Tira as marcas de setErrors, da última para a primeira: cada atributo e conteúdo volta ao que era antes. */
  /** @param {HTMLFormElement} form */
  const clearErrors = (form) => {
    for (const undo of marks.get(form)?.reverse() ?? []) undo();
    marks.delete(form);
  };
  /**
   * Marca os campos de `errors` (nome do campo e mensagem, ou lista de mensagens), liga cada mensagem ao campo e leva o foco ao resumo
   * ([data-error-summary]) ou, sem ele, ao primeiro campo inválido. Troca os erros da chamada anterior.
   * Aceita um objeto, um Map ou pares [nome, mensagem]; null e undefined valem por nenhum erro.
   * @typedef {string | string[] | null | undefined} Message
   * @param {HTMLFormElement} form @param {Record<string, Message> | Iterable<[string, Message]> | null} [errors]
   */
  const setErrors = (form, errors) => {
    clearErrors(form);
    /** @type {(() => void)[]} */
    const undo = [];
    marks.set(form, undo);
    /** @param {Element} el @param {string} name @param {string | null} value */
    const swap = (el, name, value) => {
      const before = el.getAttribute(name);
      /** @param {string | null} v */
      const put = (v) => (v === null ? el.removeAttribute(name) : el.setAttribute(name, v));
      put(value);
      undo.push(() => put(before));
    };
    /** @type {HTMLElement[]} */
    const fields = [];
    const list = doc.createElement('ul');
    const pairs = /** @type {Iterable<[string, Message]>} */ (errors && Symbol.iterator in errors ? errors : Object.entries(errors ?? {}));
    for (const [name, value] of pairs) {
      const message = [value ?? []].flat().join(' ');
      if (!message) continue;
      // Só textContent: a mensagem pode repetir o que a pessoa digitou.
      const item = doc.createElement('li');
      item.textContent = message;
      list.append(item);
      /** @param {Iterable<Element>} els @param {string} attr */
      const named = (els, attr) => /** @type {HTMLElement | undefined} */ ([...els].find((el) => el.getAttribute(attr) === name && !el.matches('[type="hidden"]')));
      // form.elements inclui os campos de fora ligados por form="id".
      const field = named(form.elements, 'name');
      const own = named(form.querySelectorAll('[data-error-for]'), 'data-error-for');
      const slot = own ?? doc.createElement('span');
      const before = [...slot.childNodes];
      slot.textContent = message;
      undo.push(() => (own ? own.replaceChildren(...before) : slot.remove()));
      if (!slot.id) undo.push(() => slot.removeAttribute('id'));
      if (!field) continue;
      if (!own) {
        slot.setAttribute('data-field-error', '');
        field.after(slot);
      }
      const ids = (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      swap(field, 'aria-invalid', 'true');
      swap(field, 'aria-describedby', [...new Set([...ids, idOf(slot)])].join(' '));
      fields.push(field);
    }
    const summary = /** @type {HTMLElement | null} */ (form.querySelector('[data-error-summary]'));
    if (summary && list.children.length) {
      swap(summary, 'role', 'alert');
      swap(summary, 'tabindex', '-1');
      swap(summary, 'hidden', null);
      summary.append(list);
      undo.push(() => list.remove());
      fields.unshift(summary);
    }
    focusFirst(fields);
  };
  // Junta ao TupikUI que já existir (o qr.js também põe o dele lá), em qualquer ordem de carga.
  const host = /** @type {Window & { TupikUI?: Record<string, unknown> }} */ (window);
  host.TupikUI = Object.assign(host.TupikUI ?? {}, { setErrors, clearErrors });

  /** O ponto caiu no fundo escuro de um modal, e não na caixa dele. */
  /** @param {EventTarget | null} target @param {MouseEvent} e @returns {target is HTMLDialogElement} */
  const onBackdrop = (target, e) => {
    if (!(target instanceof HTMLDialogElement) || !target.classList.contains('modal')) return false;
    const r = target.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  // Selecionar o texto de um campo e soltar fora da caixa também gera um clique no dialog: só conta o que começou no fundo.
  let pressedBackdrop = false;
  doc.addEventListener('pointerdown', (e) => {
    pressedBackdrop = onBackdrop(e.target, e);
  });

  doc.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const copier = t.closest('[data-copy], [data-copy-text]');
    if (copier instanceof HTMLElement) copyFrom(copier);

    // Primeira interação com contêiner inserido depois do carregamento: normaliza antes de agir.
    lazyInit(t);

    const tab = t.closest('[role="tab"]');
    if (tab instanceof HTMLElement) selectTab(tab, false);

    const opener = t.closest('[data-open]');
    const target = opener instanceof HTMLElement ? doc.getElementById(opener.dataset.open ?? '') : null;
    // Dialog já aberto: showModal() lança InvalidStateError (e um modal aberto volta sem efeito); só abre o fechado.
    if (target instanceof HTMLDialogElement) {
      // Num link, o href é o caminho de quem não tem JavaScript.
      if (opener?.closest('a')) e.preventDefault();
      if (!target.open) {
        target.showModal();
        // O clique não foca o botão em todo navegador: quem abriu é o próprio [data-open].
        if (target.classList?.contains('modal')) enterModal(target, /** @type {Focusable} */ (opener));
      }
    }

    const closer = t.closest('[data-close]');
    closer?.closest('dialog')?.close(closer.getAttribute('data-close') || '');

    // Clique no fundo escuro fecha o modal.
    if (pressedBackdrop && onBackdrop(t, e)) t.close();

    const dismiss = /** @type {HTMLButtonElement | null} */ (t.closest('[data-dismiss]'));
    const box = dismiss?.closest('.alert, .toast, .banner, [data-dismissible]');
    if (dismiss && box && box.getAttribute('aria-disabled') !== 'true' && dismiss.getAttribute('aria-disabled') !== 'true' && !dismiss.disabled) box.remove();

    const menuBox = t.closest('[data-menu-button]')?.closest('[data-menu]');
    if (menuBox instanceof HTMLElement) {
      setMenuOpen(menuBox, menuButtonOf(menuBox)?.getAttribute('aria-expanded') !== 'true');
    }
    const menuItem = t.closest('[role="menuitem"]');
    const itemBox = menuItem?.closest('[data-menu]');
    if (menuItem?.getAttribute('aria-disabled') === 'true') {
      // Item desabilitado não navega nem fecha o menu.
      e.preventDefault();
      return;
    }
    if (itemBox instanceof HTMLElement) {
      setMenuOpen(itemBox, false);
      menuButtonOf(itemBox)?.focus();
    }
    if (!t.closest('[data-menu]')) closeMenus(doc);

    const comboOption = t.closest('[role="option"]');
    const comboInput = t.closest('input[role="combobox"]');
    const comboBox = (comboOption ?? comboInput)?.closest('[data-combobox]');
    if (comboBox instanceof HTMLElement) {
      if (comboOption instanceof HTMLElement && comboPanelOf(comboBox)?.contains(comboOption)) {
        selectComboOption(comboBox, comboOption);
        comboInputOf(comboBox)?.focus();
      } else if (comboInput) {
        setComboOpen(comboBox, true);
      }
    }
    if (!t.closest('[data-combobox]')) closeCombos(doc);

    const sortTh = t.closest('[data-sort]')?.closest('th[data-sortable]');
    if (sortTh instanceof HTMLElement) sortByColumn(sortTh);

    const toggle = t.closest('[data-theme-toggle]');
    if (toggle) {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      save(KEY, next);
      syncThemeToggles();
    }

    // Menus <details>: fecha os outros e os que ficaram para trás.
    for (const d of doc.querySelectorAll('details.dropdown[open], details.navbar-mobile[open]')) {
      if (!(d instanceof HTMLDetailsElement)) continue;
      if (!d.contains(t) || t.closest('.menu-item, .nav-link')) d.open = false;
    }
  });

  doc.addEventListener('keydown', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (e.key === 'Escape') {
      // Esc dispensa a dica visível (WCAG 1.4.13) sem mover o ponteiro nem o foco.
      const focused = doc.activeElement instanceof Element ? doc.activeElement.closest('[data-tooltip]') : null;
      for (const tip of [...doc.querySelectorAll('[data-tooltip]:hover'), focused]) tip?.setAttribute('data-tooltip-hidden', '');
    }
    // Campo de escrita: Enter envia e Shift+Enter quebra a linha. Em tela de toque o Enter segue quebrando a linha,
    // e enquanto a resposta chega (aria-busy="true" no [data-composer]) nada é enviado.
    const composer = t && e.key === 'Enter' ? composerOf(t) : null;
    if (
      composer &&
      !(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) &&
      !matchMedia('(hover: none) and (pointer: coarse)').matches
    ) {
      e.preventDefault();
      const form = /** @type {HTMLFormElement | null} */ (composer.closest('form'));
      const text = String(/** @type {{value?: unknown}} */ (t).value ?? '');
      if (form && text.trim() !== '' && composer.getAttribute('aria-busy') !== 'true') form.requestSubmit?.();
      return;
    }
    if (t) {
      const tab = t.closest('[role="tab"]');
      if (tab) moveTab(e, tab);
      lazyInit(t);
      const menuBtn = t.closest('[data-menu-button]');
      const menuItem = t.closest('[role="menuitem"]');
      const menuBox = (menuItem ?? menuBtn)?.closest('[data-menu]');
      if (menuBox instanceof HTMLElement) {
        const panel = menuPanelOf(menuBox);
        const isOpen = menuButtonOf(menuBox)?.getAttribute('aria-expanded') === 'true';
        if (!menuItem && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (e.key === 'Enter' && !isOpen))) {
          e.preventDefault();
          setMenuOpen(menuBox, true);
          // -1 é o último item: a contagem dá a volta.
          focusMenuItem(menuBox, e.key === 'ArrowUp' ? -1 : 0);
          return;
        }
        // Escape/Tab valem a partir de qualquer item do menu aberto — inclusive
        // um desabilitado que tenha recebido foco programático (índice -1 na
        // lista filtrável), senão o Escape escaparia para o handler de <details>.
        if (e.key === 'Escape' && isOpen) {
          e.preventDefault();
          setMenuOpen(menuBox, false);
          menuButtonOf(menuBox)?.focus();
          return;
        }
        if (menuItem instanceof HTMLElement && panel && isOpen) {
          if (e.key === 'Tab') {
            setMenuOpen(menuBox, false);
            return;
          }
          // Space ativa item que não é <button>: o nativo já dispara click no keyup,
          // então chamar click() aqui duplicaria a ativação.
          if (
            (e.key === ' ' || e.key === 'Spacebar') &&
            menuItem.tagName !== 'BUTTON' &&
            menuItem.getAttribute('aria-disabled') !== 'true'
          ) {
            e.preventDefault();
            menuItem.click();
            return;
          }
          const items = menuItemsOf(panel);
          const i = items.indexOf(menuItem);
          if (i >= 0) {
            /** @type {Record<string, number>} */
            const moves = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 };
            const next = moves[e.key];
            if (next !== undefined) {
              e.preventDefault();
              focusMenuItem(menuBox, next);
              return;
            }
          }
        }
      }

      const comboInput = t.closest('input[role="combobox"]');
      const comboOption = t.closest('[role="option"]');
      const comboBox = (comboOption ?? comboInput)?.closest('[data-combobox]');
      if (comboBox instanceof HTMLElement) {
        const panel = comboPanelOf(comboBox);
        const isOpen = comboInputOf(comboBox)?.getAttribute('aria-expanded') === 'true';
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setComboOpen(comboBox, true);
          const current = comboActiveIndex(comboBox);
          activateComboOption(comboBox, e.key === 'ArrowDown' ? current + 1 : Math.max(current, 0) - 1);
          return;
        }
        if (e.key === 'Enter' && isOpen) {
          // Aberto, Enter nunca submete o formulário — nem sem opção ativa.
          e.preventDefault();
          const active = comboActiveIndex(comboBox);
          const option = panel && active >= 0 ? comboOptionsOf(panel)[active] : undefined;
          if (option) {
            selectComboOption(comboBox, option);
            return;
          }
        }
        if (e.key === 'Escape' && isOpen) {
          e.preventDefault();
          // A navegação com setas não escolheu nada: a marca volta para o valor atual.
          const current = (/** @type {HTMLInputElement | null} */ (comboInputOf(comboBox))?.value ?? '').trim();
          for (const o of panel ? comboOptionsOf(panel) : []) {
            o.setAttribute('aria-selected', String((o.textContent ?? '').trim() === current));
          }
          setComboOpen(comboBox, false);
          return;
        }
      }
    }
    if (e.key !== 'Escape') return;
    // Dentro de um modal, o Esc só mexe no que está nele: primeiro o menu aberto, depois (nativo) o próprio modal.
    const modal = t?.closest('dialog');
    if (modal && closeMenus(modal)) e.preventDefault();
    for (const d of doc.querySelectorAll('details.dropdown[open], details.navbar-mobile[open]')) {
      if (!(d instanceof HTMLDetailsElement) || (modal && !modal.contains(d))) continue;
      d.open = false;
      // Este Esc já fechou algo: não fecha também o modal em volta.
      e.preventDefault();
      // O foco só volta ao botão se estava no menu; quem estava em outro campo continua nele.
      if (d.contains(doc.activeElement) || doc.activeElement === doc.body) d.querySelector('summary')?.focus();
    }
  });

  // Sem entrada ao rolar nem brilho de ponteiro aqui (Task 7): movimento é do
  // @tupik/ui-motion via data-motion; sem esse script, o conteúdo fica visível.
})();
