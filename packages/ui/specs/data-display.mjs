import { STATIC, attr, l, na } from './helpers.mjs';

const doc = 'data-display';

export default [
  {
    id: 'table', doc, base: ['.table', 'th[data-sortable]'], parts: ['table-wrap', 'num', 'actions', 'muted'],
    variants: ['table-hover', 'table-striped', 'table-compact', 'table-sticky'],
    name: l('Table', 'Tabela'),
    description: l(
      'A data table. `.table-wrap` adds the border and the horizontal scroll on small screens; `.num`, `.actions` and `.muted` are cell helpers. With `ui.js`, a `th[data-sortable]` with a `<button data-sort>` sorts the rows.',
      'Uma tabela de dados. `.table-wrap` acrescenta a borda e a rolagem horizontal em telas pequenas; `.num`, `.actions` e `.muted` são auxiliares de célula. Com o `ui.js`, um `th[data-sortable]` com um `<button data-sort>` ordena as linhas.',
    ),
    attributes: [
      attr('aria-selected="true"', '.table tr', 'A selected row.', 'Uma linha selecionada.'),
      attr('data-density="compact"', '.table', 'Less vertical space, the same as `table-compact`.', 'Menos espaço vertical, igual a `table-compact`.'),
      attr('data-align="end"', '.table th, .table td', 'Aligns one cell (`center` or `end`). For amounts, prefer `.num`.', 'Alinha uma célula (`center` ou `end`). Para valores, prefira `.num`.'),
      attr('data-sticky-header', '.table', 'Keeps the header in view while the rows scroll inside a `.table-wrap` with a limited height.', 'Mantém o cabeçalho à vista enquanto as linhas rolam dentro de um `.table-wrap` de altura limitada.'),
      attr('data-sticky-col', '.table th, .table td', 'Keeps this column in view in a horizontal scroll, from 40rem up. Write it on every cell of the column.', 'Mantém a coluna à vista na rolagem horizontal, a partir de 40rem. Escreva em todas as células da coluna.'),
      attr('data-responsive', '.table', 'Below 40rem each row becomes a block, from the same markup.', 'Abaixo de 40rem cada linha vira um bloco, a partir da mesma marcação.'),
      attr('data-label="Due date"', '.table td', 'The column name, written before the value in a `data-responsive` table on a phone.', 'O nome da coluna, escrito antes do valor numa tabela `data-responsive` no celular.'),
      attr('data-sort', 'th[data-sortable] button', 'The button that sorts by this column.', 'O botão que ordena por esta coluna.'),
      attr('aria-sort="ascending"', 'th[data-sortable]', 'Set by `ui.js` on the sorted column (`ascending` or `descending`); the arrow reads it.', 'Colocado pelo `ui.js` na coluna ordenada (`ascending` ou `descending`); a seta lê esse atributo.'),
      attr('data-sort-type="number"', 'th[data-sortable]', 'Sorts the column as numbers instead of text.', 'Ordena a coluna como número em vez de texto.'),
    ],
    script: true,
    a11y: [
      l('Use a real `<table>` with `<th>` headers; the class changes no semantics.', 'Use um `<table>` real com cabeçalhos `<th>`; a classe não muda a semântica.'),
      l('Sorting is a real `<button>` in the header, and the direction is exposed as `aria-sort` on the `<th>`.', 'A ordenação é um `<button>` real no cabeçalho, e o sentido é exposto como `aria-sort` no `<th>`.'),
      l('Icon-only row actions need an `aria-label` with the name of the row.', 'Ações de linha só com ícone precisam de `aria-label` com o nome da linha.'),
    ],
    do: [l('Align numbers to the right with `.num`, header included.', 'Alinhe números à direita com `.num`, cabeçalho incluído.')],
    dont: [l('Do not use a table for layout, and do not let the page scroll sideways: wrap it in `.table-wrap`.', 'Não use tabela para layout nem deixe a página rolar de lado: envolva em `.table-wrap`.')],
  },
  {
    id: 'data-table', doc, base: ['.th-sort'], parts: ['table-bulk-bar', 'table-live'],
    name: l('Data table', 'Tabela de dados'),
    description: l(
      'Sorting, selection and paging for a `table[data-tk-table]`, from `@tupik/ui/js/data`, a script apart from `ui.js`. It ignores `th[data-sortable]`, which belongs to `ui.js`.',
      'Ordenação, seleção e paginação para uma `table[data-tk-table]`, do `@tupik/ui/js/data`, um script à parte do `ui.js`. Ele ignora `th[data-sortable]`, que é do `ui.js`.',
    ),
    attributes: [
      attr('data-tk-table', 'table', 'Turns the behaviors on. With `data-tk-table="remote"` the script only fires the events: your code sorts and pages.', 'Liga os comportamentos. Com `data-tk-table="remote"` o script só dispara os eventos: quem ordena e pagina é o seu código.'),
      attr('data-sort="amount"', 'button.th-sort', 'The name of the column in the `tupik:sort` event.', 'O nome da coluna no evento `tupik:sort`.'),
      attr('aria-sort="ascending"', 'th', 'Kept by the script on every sortable column: `ascending`, `descending` or `none`. The arrow reads it.', 'Mantido pelo script em cada coluna ordenável: `ascending`, `descending` ou `none`. A seta lê esse atributo.'),
      attr('data-value="1200.50"', 'td', 'The value to sort by when the text is not enough (a number with a dot, or an ISO date). `data-sort-value` wins over it.', 'O valor para ordenar quando o texto não basta (número com ponto ou data ISO). `data-sort-value` ganha dele.'),
      attr('data-key="1042"', 'tbody tr', 'The key of the row in the `tupik:selection` event.', 'A chave da linha no evento `tupik:selection`.'),
      attr('data-tk-select', 'input[type="checkbox"]', 'The checkbox of a row, or, inside the `thead`, the one that selects all.', 'A caixa de uma linha ou, dentro do `thead`, a que seleciona todas.'),
      attr('data-tk-for="invoices"', '.table-bulk-bar, .pagination', 'The `id` of the table this piece belongs to.', 'O `id` da tabela a que a peça pertence.'),
      attr('data-selected-count', '.table-bulk-bar *', 'Receives the number of selected rows.', 'Recebe a quantidade de linhas selecionadas.'),
      attr('data-page="2"', '.pagination .page-link', 'The page of the link, or `prev` and `next`. Without it, the number in the text counts.', 'A página do link, ou `prev` e `next`. Sem ele, vale o número do texto.'),
      attr('data-live-ascending="Sorted by {column}, A to Z"', 'table[data-tk-table]', 'The announcement of each direction (also `data-live-descending` and `data-live-none`), read by screen readers.', 'O anúncio de cada sentido (também `data-live-descending` e `data-live-none`), lido por leitores de tela.'),
    ],
    script: true,
    a11y: [
      l('Each sort control is a real `<button>`; the direction is on `aria-sort` and every change is announced in a `role="status"` region.', 'Cada controle de ordenação é um `<button>` real; o sentido fica no `aria-sort` e cada mudança é anunciada numa região `role="status"`.'),
      l('Every checkbox needs an `aria-label` with the name of the row. The one in the header is `indeterminate` while only some rows are selected.', 'Toda caixa precisa de `aria-label` com o nome da linha. A do cabeçalho fica `indeterminate` enquanto só parte das linhas está selecionada.'),
    ],
    do: [
      l('Write `hidden` on `.table-bulk-bar`: without the script it has nothing to act on.', 'Escreva `hidden` na `.table-bulk-bar`: sem o script ela não tem sobre o que agir.'),
      l('Keep a real `href` on every page link, so paging works without the script.', 'Mantenha um `href` real em cada link de página, para a paginação funcionar sem o script.'),
    ],
    dont: [l('Do not mix `.th-sort` and `th[data-sortable]` in one table.', 'Não misture `.th-sort` e `th[data-sortable]` na mesma tabela.')],
  },
  {
    id: 'toolbar', doc, base: ['.toolbar'], parts: ['grow'],
    name: l('Toolbar', 'Barra de ferramentas'),
    description: l('The bar above a table: search, filters and actions. A `.grow` child or an `.input-icon` takes the free space.', 'A barra acima de uma tabela: busca, filtros e ações. Um filho `.grow` ou um `.input-icon` ocupa o espaço livre.'),
    a11y: na(
      'Not applicable by default: it is a layout row. Add `role="toolbar"` only if you also implement arrow-key navigation between its controls.',
      'Não se aplica por padrão: é uma linha de layout. Acrescente `role="toolbar"` só se também implementar a navegação por setas entre os controles.',
    ),
    do: [l('Put the search first and the main action last.', 'Coloque a busca primeiro e a ação principal por último.')],
    dont: [l('Do not fill it with more than a few filters; move the rest to a popover.', 'Não encha com mais do que alguns filtros; leve o resto para um popover.')],
  },
  {
    id: 'stat', doc, base: ['.stat'], parts: ['stat-label', 'stat-value', 'stat-delta', 'stat-footer'],
    name: l('Stat', 'Indicador'),
    description: l('A key number with its label and an optional change.', 'Um número-chave com o seu rótulo e uma variação opcional.'),
    attributes: [
      attr('data-trend="up"', '.stat-delta', 'The direction of the change (`up` or `down`): draws the arrow and the default color.', 'O sentido da variação (`up` ou `down`): desenha a seta e a cor padrão.'),
      attr('data-tone="bad"', '.stat-delta', 'Whether the change is good, bad or neutral (`good`, `bad`, `neutral`), independent of the direction.', 'Se a variação é boa, ruim ou neutra (`good`, `bad`, `neutral`), independente do sentido.'),
    ],
    a11y: [
      l('The arrow and the color are drawn in CSS and are not read: write the sign in the text ("+12%", "-3%").', 'A seta e a cor são desenhadas em CSS e não são lidas: escreva o sinal no texto ("+12%", "-3%").'),
    ],
    do: [l('Set `data-tone` when up is not good, such as a rising default rate.', 'Defina `data-tone` quando subir não é bom, como numa inadimplência crescente.')],
    dont: [l('Do not show a number without its label and period.', 'Não mostre um número sem o rótulo e o período.')],
  },
  {
    id: 'stat-group', doc, base: ['.stat-group'],
    name: l('Stat group', 'Faixa de indicadores'),
    description: l('A strip of stats separated by lines, without a card around each one.', 'Uma faixa de indicadores separados por linhas, sem cartão em volta de cada um.'),
    a11y: STATIC,
    do: [l('Show at most four stats in a strip.', 'Mostre no máximo quatro indicadores numa faixa.')],
    dont: [l('Do not wrap each stat of the strip in its own card.', 'Não envolva cada indicador da faixa no seu próprio cartão.')],
  },
  {
    id: 'bars', doc, base: ['.bars'],
    name: l('Bars', 'Barras'),
    description: l('A small bar chart in CSS only: each `<span>` is a bar whose height is `--v` (0 to 1) and whose caption is `data-label`.', 'Um pequeno gráfico de barras só com CSS: cada `<span>` é uma barra com altura `--v` (0 a 1) e legenda em `data-label`.'),
    attributes: [
      attr('data-label="Mon"', '.bars > span', 'The caption under the bar.', 'A legenda embaixo da barra.'),
      attr('data-muted', '.bars > span', 'A bar in the neutral color.', 'Uma barra na cor neutra.'),
    ],
    a11y: [
      l('The bars and their captions are drawn in CSS: give the chart `role="img"` and an `aria-label` that states the main number.', 'As barras e as legendas são desenhadas em CSS: dê ao gráfico `role="img"` e um `aria-label` que diga o número principal.'),
    ],
    do: [l('Write the main number in text next to the chart.', 'Escreva o número principal em texto ao lado do gráfico.')],
    dont: [l('Do not use it for exact values or many series; use the charts package.', 'Não use para valores exatos nem para várias séries; use o pacote de gráficos.')],
  },
  {
    id: 'list', doc, base: ['.list'], parts: ['list-item', 'list-item-main'], modifiers: ['list-padded', 'list-interactive'],
    name: l('List', 'Lista'),
    description: l('Rows with content on the left and an action or value on the right, separated by lines.', 'Linhas com conteúdo à esquerda e uma ação ou valor à direita, separadas por linhas.'),
    a11y: na(
      'Not applicable beyond list semantics: use `<ul>` and `<li>`. `list-interactive` only adds the hover color; the clickable thing is still the link or button inside the row.',
      'Não se aplica além da semântica de lista: use `<ul>` e `<li>`. `list-interactive` só acrescenta a cor de hover; o que se clica continua sendo o link ou botão dentro da linha.',
    ),
    do: [l('Use it for items that have an action.', 'Use para itens que têm uma ação.')],
    dont: [l('Do not use it for data with several columns; that is a `.table`.', 'Não use para dados com várias colunas; isso é uma `.table`.')],
  },
  {
    id: 'dl', doc, base: ['.dl'],
    name: l('Description list', 'Lista de pares'),
    description: l('Label and value pairs on a `<dl>`, one `<div>` per pair.', 'Pares de rótulo e valor num `<dl>`, um `<div>` por par.'),
    a11y: na(
      'Not applicable beyond the native element: `<dl>`, `<dt>` and `<dd>` already expose the pairs.',
      'Não se aplica além do elemento nativo: `<dl>`, `<dt>` e `<dd>` já expõem os pares.',
    ),
    do: [l('Use it for the details of one record.', 'Use para os detalhes de um registro.')],
    dont: [l('Do not use it to compare several records; that is a `.table`.', 'Não use para comparar vários registros; isso é uma `.table`.')],
  },
  {
    id: 'timeline', doc, base: ['.timeline'],
    name: l('Timeline', 'Linha do tempo'),
    description: l('Events in order on an `<ol>`, each with a `<time>` and a marker on a vertical line.', 'Eventos em ordem num `<ol>`, cada um com um `<time>` e um marcador numa linha vertical.'),
    a11y: na(
      'Not applicable beyond the native elements: the `<ol>` gives the order and `<time datetime>` the date. The line and the markers are decoration.',
      'Não se aplica além dos elementos nativos: o `<ol>` dá a ordem e o `<time datetime>` a data. A linha e os marcadores são decoração.',
    ),
    do: [l('Write the `datetime` attribute on each `<time>`.', 'Escreva o atributo `datetime` em cada `<time>`.')],
    dont: [l('Do not use it for the steps of a flow; that is `.steps`.', 'Não use para as etapas de um fluxo; isso é `.steps`.')],
  },
  {
    id: 'empty', doc, base: ['.empty'], parts: ['empty-icon', 'empty-title', 'empty-text'], modifiers: ['empty-dashed'],
    name: l('Empty state', 'Estado vazio'),
    description: l('What a list or a table shows when it has nothing: an icon, a title, one sentence and the next step.', 'O que uma lista ou tabela mostra quando não tem nada: um ícone, um título, uma frase e o próximo passo.'),
    a11y: na(
      'Not applicable as a role: it is content in the normal flow. The icon is decoration (`aria-hidden="true"`).',
      'Não se aplica como papel: é conteúdo no fluxo normal. O ícone é decoração (`aria-hidden="true"`).',
    ),
    do: [l('Always offer the next step as a button or a link.', 'Sempre ofereça o próximo passo como botão ou link.')],
    dont: [l('Do not leave a list or a table blank when it is empty.', 'Não deixe uma lista ou tabela em branco quando está vazia.')],
  },
  {
    id: 'progress', doc, base: ['.progress'], variants: ['progress-success', 'progress-warning', 'progress-danger', 'progress-indeterminate'],
    sizes: ['progress-sm', 'progress-lg'],
    name: l('Progress bar', 'Barra de progresso'),
    description: l('A horizontal bar filled up to `--value`. `progress-indeterminate` is the bar for a wait with no known amount: a segment that travels along the track.', 'Uma barra horizontal preenchida até `--value`. `progress-indeterminate` é a barra para uma espera sem quantidade conhecida: um trecho que percorre a trilha.'),
    a11y: [
      l('Write `role="progressbar"` with `aria-valuenow` and a name (`aria-label` or `aria-labelledby`); the fill is only drawn.', 'Escreva `role="progressbar"` com `aria-valuenow` e um nome (`aria-label` ou `aria-labelledby`); o preenchimento é só desenho.'),
      l('An indeterminate bar has no `aria-valuenow`: the missing value is what tells assistive technology the amount is unknown. Under `prefers-reduced-motion` it stays still, as a dimmed full bar.', 'Uma barra indeterminada não tem `aria-valuenow`: a falta do valor é o que diz à tecnologia assistiva que a quantidade é desconhecida. Com `prefers-reduced-motion` ela fica parada, como uma barra cheia esmaecida.'),
    ],
    do: [l('Keep `--value` and `aria-valuenow` in sync.', 'Mantenha `--value` e `aria-valuenow` iguais.')],
    dont: [l('Do not use the color variants as the only sign of a problem; say it in text.', 'Não use as variantes de cor como único sinal de problema; diga em texto.')],
  },
  {
    id: 'spinner', doc, base: ['.spinner'], sizes: ['spinner-lg'],
    name: l('Spinner', 'Indicador de carregamento'),
    description: l('A rotating ring for a short wait of unknown length.', 'Um anel giratório para uma espera curta de duração desconhecida.'),
    a11y: [
      l('It has no text: add `role="status"` with an `aria-label` ("Loading"), or put visible text next to it.', 'Não tem texto: acrescente `role="status"` com `aria-label` ("Carregando"), ou coloque texto visível ao lado.'),
      l('The package reduces animation under `prefers-reduced-motion`, so the ring may look still: the text is what tells people it is loading.', 'O pacote reduz as animações com `prefers-reduced-motion`, então o anel pode parecer parado: é o texto que diz que está carregando.'),
    ],
    do: [l('Use it inside the area that is loading.', 'Use dentro da área que está carregando.')],
    dont: [l('Do not use a spinner alone for a table or a list; use a `.skeleton`.', 'Não use só um spinner para tabela ou lista; use um `.skeleton`.')],
  },
  {
    id: 'skeleton', doc, base: ['.skeleton'], modifiers: ['skeleton-text', 'skeleton-circle'],
    name: l('Skeleton', 'Esqueleto'),
    description: l('A placeholder in the shape of the content that is loading. Size it with utilities (`h-4 w-1/2`).', 'Um marcador no formato do conteúdo que está carregando. Dimensione com utilitários (`h-4 w-1/2`).'),
    a11y: [
      l('The blocks are empty: mark the loading container with `aria-busy="true"` and hide the blocks with `aria-hidden="true"`.', 'Os blocos são vazios: marque o contêiner em carregamento com `aria-busy="true"` e esconda os blocos com `aria-hidden="true"`.'),
      l('The shimmer stops under `prefers-reduced-motion`.', 'O brilho para com `prefers-reduced-motion`.'),
    ],
    do: [l('Match the layout of the real content so the page does not jump.', 'Repita o layout do conteúdo real para a página não pular.')],
    dont: [l('Do not leave it on screen after the data arrives or fails.', 'Não deixe na tela depois que o dado chega ou falha.')],
  },
];
