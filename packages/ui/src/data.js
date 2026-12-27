// @ts-check
/*! Tupik UI | MIT */
// Tabela de dados: ordenação, seleção e paginação de table[data-tk-table]. Script à parte (@tupik/ui/js/data): funciona
// com ou sem o ui.js e nada daqui entra nele. A tabela antiga do ui.js é th[data-sortable]; esta ignora esses th, então
// cada clique tem um dono só. Paginação e barra de ações apontam para a tabela com data-tk-for="<id>". Sem dependências.
(() => {
  // A marca fica no documento, não no HTML: carregado duas vezes, cada clique valeria por dois.
  const doc = /** @type {Document & { tkData?: boolean }} */ (document);
  if (doc.tkData) return;
  doc.tkData = true;
  doc.documentElement.classList.add('tk-js');

  const TABLE = 'table[data-tk-table]';
  const SORT = TABLE + ' th:not([data-sortable]) .th-sort';

  /** @param {ParentNode} from @param {string} selector @returns {HTMLElement[]} */
  const all = (from, selector) => [.../** @type {NodeListOf<HTMLElement>} */ (from.querySelectorAll(selector))];
  /** @param {Element} el @param {string} selector */
  const up = (el, selector) => /** @type {HTMLTableCellElement} */ (el.closest(selector));

  // ---- seleção

  /** @param {Element} table @param {string} place @returns {HTMLInputElement[]} */
  const boxes = (table, place) => /** @type {HTMLInputElement[]} */ (all(table, place + ' [data-tk-select]'));
  /** As que a mestre alcança: nem desabilitadas nem em linha escondida. @param {Element} table */
  const reach = (table) => boxes(table, 'tr[data-key]').filter((box) => !box.disabled && !up(box, 'tr').hidden);

  /**
   * Põe a tabela de acordo com as caixas e devolve as chaves escolhidas. Roda a cada mudança da página:
   * sem nada a mudar, não mexe nos filhos de ninguém.
   * @param {HTMLElement} table @returns {(string | undefined)[]}
   */
  const refresh = (table) => {
    for (const button of all(table, SORT)) up(button, 'th').ariaSort ??= 'none';

    const keys = boxes(table, 'tr[data-key]')
      .filter((box) => (up(box, 'tr').ariaSelected = '' + box.checked) === 'true')
      .map((box) => up(box, 'tr').dataset.key);
    const count = keys.length;
    for (const box of boxes(table, 'thead')) {
      box.checked = !!reach(table)[0] && reach(table).every((other) => other.checked);
      box.indeterminate = !box.checked && !!count;
    }
    // Comparar o id dispensa escapar um seletor.
    for (const bar of all(doc, '.table-bulk-bar')) if (bar.dataset.tkFor === table.id) {
      bar.hidden = !count;
      // Escrever o mesmo texto de novo acordaria o observador para sempre.
      for (const el of all(bar, '[data-selected-count]')) if (el.textContent !== '' + count) el.textContent = '' + count;
    }
    return keys;
  };

  // ---- ordenação

  /** Uma linha, com o seu lugar na ordem em que a página a trouxe. @typedef {HTMLTableRowElement & { tkPlace?: number }} Row */
  let place = 0;

  /** @param {HTMLElement} button */
  const sort = (button) => {
    const th = up(button, 'th');
    const table = /** @type {HTMLTableElement} */ (button.closest('table'));
    const direction = th.ariaSort === 'ascending' ? 'descending' : th.ariaSort === 'descending' ? 'none' : 'ascending';
    for (const other of all(table, SORT)) up(other, 'th').ariaSort = 'none';
    th.ariaSort = direction;

    if (table.dataset.tkTable !== 'remote') {
      /** @type {string | string[]} */
      let lang = up(table, '[lang]')?.lang || [];
      // Um lang que o Intl recusa (pt_BR) não pode parar a ordenação: vale o idioma do navegador.
      try {
        (1.5).toLocaleString(lang);
      } catch {
        lang = [];
      }
      const decimal = (1.5).toLocaleString(lang)[1];
      const { compare } = new Intl.Collator(lang, { numeric: true });
      for (const body of table.tBodies) {
        const rows = /** @type {Row[]} */ ([...body.rows]).map((row) => {
          const cell = /** @type {HTMLElement | undefined} */ (row.children[th.cellIndex]);
          const raw = cell?.dataset.sortValue ?? cell?.dataset.value;
          const text = (raw ?? cell?.textContent ?? '').trim();
          // O atributo (data-sort-value ou data-value) está em formato de máquina; o texto, no formato do idioma da tabela. Do texto saem moeda, espaços e o
          // separador de milhar, que tem três algarismos depois: assim uma data não vira número.
          const number = Number(raw ?? text.replace(/\s|%|[A-Z]{0,2}\p{Sc}|[.,](?=\d{3}(\D|$))/gu, (sign) => (sign === decimal ? sign : '')).replace(/** @type {string} */ (decimal), '.'));
          // Número (0) vem antes de texto (1) e célula vazia (2) fica no fim, nos dois sentidos.
          return { row, at: (row.tkPlace ??= ++place), text, number, group: text ? +isNaN(number) : 2 };
        });
        rows.sort((a, b) =>
          (direction !== 'none' && (a.group - b.group || (direction === 'ascending' ? 1 : -1) * (a.group ? compare(a.text, b.text) : a.number - b.number))) || a.at - b.at);
        body.append(...rows.map(({ row }) => row));
      }
    }

    // data-live-ascending, data-live-descending e data-live-none, na tabela, trocam o anúncio.
    const text = table.getAttribute('data-live-' + direction) ?? 'Sort by {column}: ' + direction;
    live.textContent = text.replace('{column}', () => /** @type {string} */ (button.textContent));
    table.dispatchEvent(new CustomEvent('tupik:sort', { bubbles: true, detail: { column: button.dataset.sort, direction } }));
  };

  // ---- paginação

  /** O número de um link: data-page ou, sem ele, o texto. @param {HTMLElement} link */
  const pageOf = (link) => Number(link.dataset.page ?? link.textContent);
  /** @param {HTMLElement} link */
  const stepOf = (link) => ({ next: 1, prev: -1 })[/** @type {string} */ (link.dataset.page)];

  /** @param {MouseEvent} e @param {HTMLElement} link */
  const turn = (e, link) => {
    const nav = up(link, '.pagination');
    const table = doc.getElementById(/** @type {string} */ (nav.dataset.tkFor));
    const links = all(nav, '.page-link');
    // A página atual é a marcada. Numa lista encurtada ela pode não ter link: vale a guardada em data-page, na nav. Sem as
    // duas, o texto da paginação inteira não é um número, e anterior e próxima ficam como links.
    const current = pageOf(links.find((some) => some.ariaCurrent === 'page') ?? nav);
    const step = stepOf(link);
    const page = step ? current + step : pageOf(link);
    // Uma paginação que não aponta para uma tabela é só links.
    if (!table) return;
    if (link.ariaDisabled === 'true') return e.preventDefault();
    // Sem remote o link navega, e quem marca a página é o servidor. Com Ctrl, Cmd ou Shift o navegador abre onde a pessoa pediu.
    if (page && table.dataset.tkTable === 'remote' && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
      e.preventDefault();
      nav.dataset.page = '' + page;
      for (const other of links) {
        const way = stepOf(other);
        if (way) other.ariaDisabled = '' + !links.some((some) => way * pageOf(some) > way * page);
        else other.ariaCurrent = pageOf(other) === page ? 'page' : null;
      }
      if (page !== current) table.dispatchEvent(new CustomEvent('tupik:page', { bubbles: true, detail: { page } }));
    }
  };

  // ---- ligação

  // Uma região viva para todas as tabelas, no fim do body: nada entra no meio do HTML da aplicação. Ela precisa estar na
  // página antes do primeiro anúncio.
  const live = doc.createElement('p');
  live.className = 'table-live';
  live.setAttribute('role', 'status'); // a propriedade role é mais nova que as aria*
  doc.body.append(live);

  const start = () => all(doc, TABLE).map(refresh);
  start();
  // Tabelas e linhas que a aplicação põe, tira ou troca: a contagem acompanha, sem evento (quem trocou já sabe).
  new MutationObserver(start).observe(doc.body, { childList: true, subtree: true });

  doc.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    const button = up(target, SORT);
    const link = up(target, '.pagination .page-link');
    if (button) sort(button);
    if (link) turn(e, link);
  });

  doc.addEventListener('change', (e) => {
    const box = /** @type {HTMLInputElement | null} */ (/** @type {Element} */ (e.target).closest(TABLE + ' [data-tk-select]'));
    if (!box) return;
    const table = up(box, 'table');
    if (up(box, 'thead')) for (const other of reach(table)) other.checked = box.checked;
    table.dispatchEvent(new CustomEvent('tupik:selection', { bubbles: true, detail: { keys: refresh(table) } }));
  });
})();
