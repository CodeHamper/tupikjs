import { l } from '../i18n';
import type { PackageLanding } from './types';
import { uiCdn } from '../ui/shared';

const usage = `<link rel="stylesheet" href="${uiCdn('charts.min.css')}">
<script type="module" src="${uiCdn('charts.js')}"></script>

<!-- the table is the data: readable before the script runs -->
<tk-chart type="bar" colors="success danger" legend label="Orders">
  <table>
    <thead><tr><th>Week</th><th>Delivered</th><th>Returned</th></tr></thead>
    <tbody>
      <tr><td>W1</td><td>42</td><td>3</td></tr>
      <tr><td>W2</td><td>51</td><td>5</td></tr>
    </tbody>
  </table>
</tk-chart>

<!-- one value, no table -->
<tk-chart type="gauge" value="72" min="0" max="100" label="Goal completed"></tk-chart>

<!-- a small line for cards and table rows -->
<tk-sparkline values="12 18 15 22 19" label="Last 5 days"></tk-sparkline>`;

export const uiCharts: PackageLanding = {
  slug: 'ui-charts',
  name: '@tupik/ui-charts',
  icon: 'chart-line',
  tagline: l('Charts drawn from an HTML table, as one custom element.', 'Gráficos desenhados a partir de uma tabela HTML, num custom element.'),
  title: l('Charts that start as ', 'Gráficos que começam como '),
  accent: l('a table.', 'uma tabela.'),
  lead: l(
    'Line, area, bar, donut, pie, gauge and sparkline in one custom element. You write a plain `<table>`; the element draws the SVG next to it and takes the colors from the theme.',
    'Linha, área, barra, rosca, pizza, medidor e sparkline num custom element. Você escreve uma `<table>` comum; o elemento desenha o SVG ao lado e pega as cores do tema.',
  ),
  description: l(
    'Charts for Tupik UI: line, area, bar, donut, pie, gauge and sparkline as a dependency-free web component that reads an HTML table and the theme tokens.',
    'Gráficos do Tupik UI: linha, área, barra, rosca, pizza, medidor e sparkline num web component sem dependências que lê uma tabela HTML e os tokens do tema.',
  ),
  install: 'npm i @tupik/ui-charts',
  docs: { label: l('Read the chart docs', 'Ler a documentação'), href: '/ui/docs/charts/' },
  facts: [
    { value: l('7', '7'), label: l('chart types in one element', 'tipos de gráfico num elemento') },
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em produção') },
    { value: l('8', '8'), label: l('color tokens for the series', 'tokens de cor para as séries') },
    { value: l('4', '4'), label: l('number formats, currency included', 'formatos de número, moeda incluída') },
  ],
  demo: {
    kind: 'charts-redraw',
    heading: {
      eyebrow: l('Try it', 'Experimente'),
      title: l('Change the data, watch it redraw', 'Troque os dados e veja o gráfico redesenhar'),
      lead: l(
        'The chart is drawn from the table inside it. Change the type or the data: the rows update and the element draws again.',
        'O gráfico é desenhado a partir da tabela que ele contém. Troque o tipo ou os dados: as linhas mudam e o elemento desenha de novo.',
      ),
    },
  },
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('The data stays in the page', 'O dado continua na página'),
      lead: l('No config object, no canvas, no chart library to learn.', 'Sem objeto de configuração, sem canvas, sem biblioteca de gráficos para aprender.'),
    },
    items: [
      {
        id: 'table',
        icon: 'table',
        wide: true,
        title: l('The table is the source', 'A tabela é a fonte'),
        text: l(
          'The first column holds the labels and each other column is a series. Without JavaScript the table still shows the numbers, and screen readers and copy keep using it.',
          'A primeira coluna tem os rótulos e cada outra coluna é uma série. Sem JavaScript a tabela continua mostrando os números, e leitores de tela e a cópia continuam usando a tabela.',
        ),
      },
      {
        id: 'theme',
        icon: 'sun',
        title: l('Colors from the theme', 'Cores do tema'),
        text: l('Series use `--tk-chart-1` to `--tk-chart-8`, set for light and dark. `colors="success danger"` picks named entries.', 'As séries usam `--tk-chart-1` a `--tk-chart-8`, definidos para claro e escuro. `colors="success danger"` escolhe entradas com nome.'),
      },
      {
        id: 'numbers',
        icon: 'hash',
        title: l('Numbers in any notation', 'Números em qualquer notação'),
        text: l('Reads `1,234.56` and `1.234,56`, currency symbols and percent signs. Dates like `2026-03` follow the page language.', 'Lê `1,234.56` e `1.234,56`, símbolos de moeda e porcentagem. Datas como `2026-03` seguem o idioma da página.'),
      },
      {
        id: 'keyboard',
        icon: 'monitor',
        title: l('Keyboard and screen readers', 'Teclado e leitor de tela'),
        text: l('Points take focus, arrows move between them, and the current value goes to a polite live region.', 'Os pontos recebem foco, as setas andam entre eles e o valor atual vai para uma região live de prioridade baixa.'),
      },
      {
        id: 'live',
        icon: 'refresh',
        title: l('Redraws on its own', 'Redesenha sozinho'),
        text: l('A ResizeObserver follows the size and a MutationObserver follows the table, so changing a cell updates the chart.', 'Um ResizeObserver acompanha o tamanho e um MutationObserver acompanha a tabela, então mudar uma célula atualiza o gráfico.'),
      },
      {
        id: 'sources',
        icon: 'database',
        title: l('Other data sources', 'Outras fontes de dado'),
        text: l('A `values` list, a gauge `value` or a `<script type="application/json">` child when a server builds the data.', 'Uma lista em `values`, o `value` do medidor ou um filho `<script type="application/json">` quando o servidor monta o dado.'),
      },
      {
        id: 'safe',
        icon: 'shield-check',
        wide: true,
        title: l('Safe with any table text', 'Seguro com qualquer texto da tabela'),
        text: l(
          'Tooltips and legends use `textContent`, so table data is never read as HTML. Each chart has `role="img"` and a label that sums up the points, the first and last values and the maximum.',
          'Tooltip e legenda usam `textContent`, então o dado da tabela nunca vira HTML. Cada gráfico tem `role="img"` e um rótulo que resume os pontos, o primeiro e o último valor e o máximo.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('A chart is a table with a tag around it', 'Um gráfico é uma tabela dentro de uma tag'),
      lead: l('One stylesheet, one module script, and the markup you already know.', 'Uma folha de estilo, um script de módulo e a marcação que você já conhece.'),
    },
    points: [
      l('`type` picks the chart: `line`, `area`, `bar`, `donut`, `pie`, `gauge` or `sparkline`.', '`type` escolhe o gráfico: `line`, `area`, `bar`, `donut`, `pie`, `gauge` ou `sparkline`.'),
      l('`stacked`, `layout="horizontal"`, `curve="linear"` and `format="compact"` cover the common variations.', '`stacked`, `layout="horizontal"`, `curve="linear"` e `format="compact"` cobrem as variações comuns.'),
      l('Animations only play when the user has not asked for reduced motion.', 'As animações só rodam quando a pessoa não pediu movimento reduzido.'),
    ],
    code: usage,
    label: 'index.html',
  },
  cta: {
    title: l('Turn your next table into a chart', 'Transforme a próxima tabela em gráfico'),
    lead: l('Install it, wrap a table in `<tk-chart>` and pick a type.', 'Instale, coloque uma tabela dentro de `<tk-chart>` e escolha o tipo.'),
  },
};
