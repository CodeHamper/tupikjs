import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { uiCdn } from '../shared';

/** Visão geral dos gráficos: instalação, dados, atributos, tema e acessibilidade. */
const page: UiDocPage = {
  slug: 'charts',
  group: 'charts',
  order: 1,
  title: l('Charts', 'Gráficos'),
  description: l(
    'Line, area, bar, donut, gauge and sparkline charts, drawn from a plain HTML table with the theme colors.',
    'Gráficos de linha, área, barra, rosca, medidor e minigráfico, desenhados a partir de uma tabela HTML com as cores do tema.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Overview', 'Visão geral'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`<tk-chart>\` draws an SVG chart from a plain \`<table>\` inside it. The table is the data, the chart is the picture, and screen readers get the table. There is no JavaScript to write: the element reads the table, sizes itself to the column, and redraws when the width changes.

            Pick the chart with \`type\`: \`line\`, \`area\`, \`bar\`, \`donut\`, \`pie\`, \`gauge\` or \`sparkline\`. \`<tk-sparkline>\` is a short alias with \`type="sparkline"\` by default.
            `,
            `
            O \`<tk-chart>\` desenha um gráfico SVG a partir de uma \`<table>\` HTML simples dentro dele. A tabela traz os dados, o gráfico é a imagem, e os leitores de tela leem a tabela. Não é preciso escrever JavaScript: o elemento lê a tabela, ocupa a largura da coluna e redesenha quando a largura muda.

            Escolha o gráfico com \`type\`: \`line\`, \`area\`, \`bar\`, \`donut\`, \`pie\`, \`gauge\` ou \`sparkline\`. \`<tk-sparkline>\` é um atalho com \`type="sparkline"\` por padrão.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="area" height="240" format="compact">
  <table>
    <caption>Visits per month</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">Visits</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>4200</td></tr>
      <tr><th scope="row">2026-02</th><td>5100</td></tr>
      <tr><th scope="row">2026-03</th><td>4800</td></tr>
      <tr><th scope="row">2026-04</th><td>6900</td></tr>
      <tr><th scope="row">2026-05</th><td>7600</td></tr>
      <tr><th scope="row">2026-06</th><td>8300</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="area" height="240" format="compact">
  <table>
    <caption>Visitas por mês</caption>
    <thead><tr><th scope="col">Mês</th><th scope="col">Visitas</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>4200</td></tr>
      <tr><th scope="row">2026-02</th><td>5100</td></tr>
      <tr><th scope="row">2026-03</th><td>4800</td></tr>
      <tr><th scope="row">2026-04</th><td>6900</td></tr>
      <tr><th scope="row">2026-05</th><td>7600</td></tr>
      <tr><th scope="row">2026-06</th><td>8300</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
      ],
    },
    {
      id: 'install',
      title: l('Install', 'Instalação'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'With npm, import the script and the stylesheet once. Without a build step, link both files from the Tupik site. Load the stylesheet before the script; the script is a module and runs after the page is parsed.',
            'Com npm, importe o script e a folha de estilo uma vez. Sem etapa de build, aponte para os dois arquivos do site do Tupik. Carregue a folha de estilo antes do script; o script é um módulo e roda depois que o HTML é lido.',
          ),
        },
        {
          kind: 'code',
          lang: 'bash',
          title: l('npm', 'npm'),
          code: 'npm install @tupik/ui-charts',
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('From the CDN, no build', 'Pelo CDN, sem build'),
          code: `<link rel="stylesheet" href="${uiCdn('charts.min.css')}">
<script type="module" src="${uiCdn('charts.js')}"></script>`,
        },
        {
          kind: 'code',
          lang: 'js',
          title: l('Bundlers', 'Bundlers'),
          code: `import '@tupik/ui-charts';
import '@tupik/ui-charts/css';`,
        },
      ],
    },
    {
      id: 'data',
      title: l('Data', 'Dados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Write the data as a table. The first column holds the labels (categories, dates, slice names). Each further column is one series, and its header is the series name. Put the header in \`<thead>\`; the body rows are the data. Without a header, every row is data and the series have no names.

            The element looks for data in this order, and uses the first one it finds:

            1. a \`values\` attribute (\`values="3, 5, 8"\`), for sparklines and quick single series;
            2. for \`gauge\`, a \`value\` attribute;
            3. a \`<script type="application/json">\` child;
            4. the \`<table>\` child.

            Numbers are read from the cell text: \`1.234,56\`, \`1,234.56\`, \`R$ 120\` and \`45%\` all work. When a cell is ambiguous, put the exact number in \`data-value="1234.56"\`.
            `,
            `
            Escreva os dados em uma tabela. A primeira coluna traz os rótulos (categorias, datas, nomes das fatias). Cada coluna seguinte é uma série, e o cabeçalho dela é o nome da série. Ponha o cabeçalho no \`<thead>\`; as linhas do \`<tbody>\` são os dados. Sem cabeçalho, toda linha é dado e as séries ficam sem nome.

            O elemento procura os dados nesta ordem e usa o primeiro que encontrar:

            1. um atributo \`values\` (\`values="3, 5, 8"\`), para minigráficos e séries únicas rápidas;
            2. para \`gauge\`, um atributo \`value\`;
            3. um filho \`<script type="application/json">\`;
            4. o filho \`<table>\`.

            Os números são lidos do texto da célula: \`1.234,56\`, \`1,234.56\`, \`R$ 120\` e \`45%\` funcionam. Quando a célula for ambígua, ponha o número exato em \`data-value="1234.56"\`.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('JSON, when the data comes from code', 'JSON, quando os dados vêm de código'),
          code: `<tk-chart type="bar">
  <script type="application/json">
    { "labels": ["Mon", "Tue", "Wed"], "series": [{ "name": "Orders", "values": [12, 19, 7] }] }
  </script>
</tk-chart>`,
        },
      ],
    },
    {
      id: 'attributes',
      title: l('Attributes', 'Atributos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Attribute | Values | Default | Notes |
            | --- | --- | --- | --- |
            | \`type\` | \`line\`, \`area\`, \`bar\`, \`donut\`, \`pie\`, \`gauge\`, \`sparkline\` | \`line\` | \`<tk-sparkline>\` defaults to \`sparkline\`. |
            | \`layout\` | \`vertical\`, \`horizontal\` | \`vertical\` | Bars only. |
            | \`stacked\` | boolean | off | Bars and areas: series add up. |
            | \`area\` | boolean | off | Fills a sparkline. |
            | \`curve\` | \`smooth\`, \`linear\` | \`smooth\` | Lines and areas. |
            | \`format\` | \`number\`, \`compact\`, \`percent\`, \`currency\` | \`number\` | \`percent\` expects fractions: \`0.42\` shows 42%. |
            | \`currency\` | ISO code, such as \`BRL\` | \`USD\` | Used with \`format="currency"\`. |
            | \`legend\` | \`auto\`, \`none\` | \`auto\` | Shown for several series, donuts and pies. |
            | \`height\` | pixels | 280 (gauge 180, sparkline 48) | The width always follows the column. |
            | \`colors\` | \`brand accent success warning danger info neutral\` | the series scale | One name per series, in order. |
            | \`label\` | text | none | Centre of a donut, or caption under a gauge value. |
            | \`min\`, \`max\` | numbers | \`0\`, \`100\` | Gauge limits. |
            | \`value\` | number | none | Gauge value. |
            | \`values\` | comma list | none | Data for a sparkline or a single series. |
            | \`aria-label\` | text | generated summary | Replaces the description read by screen readers. |
            `,
            `
            | Atributo | Valores | Padrão | Observações |
            | --- | --- | --- | --- |
            | \`type\` | \`line\`, \`area\`, \`bar\`, \`donut\`, \`pie\`, \`gauge\`, \`sparkline\` | \`line\` | \`<tk-sparkline>\` usa \`sparkline\` por padrão. |
            | \`layout\` | \`vertical\`, \`horizontal\` | \`vertical\` | Só barras. |
            | \`stacked\` | booleano | desligado | Barras e áreas: as séries se somam. |
            | \`area\` | booleano | desligado | Preenche um minigráfico. |
            | \`curve\` | \`smooth\`, \`linear\` | \`smooth\` | Linhas e áreas. |
            | \`format\` | \`number\`, \`compact\`, \`percent\`, \`currency\` | \`number\` | \`percent\` espera frações: \`0.42\` mostra 42%. |
            | \`currency\` | código ISO, como \`BRL\` | \`USD\` | Usado com \`format="currency"\`. |
            | \`legend\` | \`auto\`, \`none\` | \`auto\` | Aparece com várias séries, roscas e pizzas. |
            | \`height\` | pixels | 280 (medidor 180, minigráfico 48) | A largura sempre acompanha a coluna. |
            | \`colors\` | \`brand accent success warning danger info neutral\` | a escala das séries | Um nome por série, na ordem. |
            | \`label\` | texto | nenhum | Centro da rosca, ou legenda sob o valor do medidor. |
            | \`min\`, \`max\` | números | \`0\`, \`100\` | Limites do medidor. |
            | \`value\` | número | nenhum | Valor do medidor. |
            | \`values\` | lista separada por vírgula | nenhum | Dados de um minigráfico ou de uma série. |
            | \`aria-label\` | texto | resumo gerado | Substitui a descrição lida por leitores de tela. |
            `,
          ),
        },
      ],
    },
    {
      id: 'theming',
      title: l('Theming', 'Tema'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Series colors come from the theme. `--tk-chart-1` to `--tk-chart-8` point to the brand, accent, success, danger, warning, info and neutral scales, with lighter steps in dark mode. Every `data-brand` and light or dark theme recolors the charts without changing the markup. To change one chart, name the colors in `colors`, or set the variables on that element.',
            'As cores das séries vêm do tema. `--tk-chart-1` a `--tk-chart-8` apontam para as escalas de marca, destaque, sucesso, perigo, aviso, informação e neutra, com tons mais claros no modo escuro. Trocar `data-brand` ou o tema claro ou escuro recolore os gráficos, sem mudar a marcação. Para mudar um gráfico, nomeie as cores em `colors` ou defina as variáveis nesse elemento.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="bar" colors="success danger" height="220">
  <table>
    <caption>Delivered and returned orders</caption>
    <thead><tr><th scope="col">Week</th><th scope="col">Delivered</th><th scope="col">Returned</th></tr></thead>
    <tbody>
      <tr><th scope="row">W1</th><td>128</td><td>9</td></tr>
      <tr><th scope="row">W2</th><td>141</td><td>12</td></tr>
      <tr><th scope="row">W3</th><td>119</td><td>17</td></tr>
      <tr><th scope="row">W4</th><td>157</td><td>8</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="bar" colors="success danger" height="220">
  <table>
    <caption>Pedidos entregues e devolvidos</caption>
    <thead><tr><th scope="col">Semana</th><th scope="col">Entregues</th><th scope="col">Devolvidos</th></tr></thead>
    <tbody>
      <tr><th scope="row">S1</th><td>128</td><td>9</td></tr>
      <tr><th scope="row">S2</th><td>141</td><td>12</td></tr>
      <tr><th scope="row">S3</th><td>119</td><td>17</td></tr>
      <tr><th scope="row">S4</th><td>157</td><td>8</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
        {
          kind: 'code',
          lang: 'css',
          title: l('Own colors for one chart', 'Cores próprias para um gráfico'),
          code: `.sales-chart {
  --tk-chart-1: oklch(0.7 0.15 300);
  --tk-chart-2: var(--tk-warning-500);
}`,
        },
      ],
    },
    {
      id: 'accessibility',
      title: l('Accessibility', 'Acessibilidade'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The table stays in the DOM. Once the chart is drawn, the table is visually hidden but still read by screen readers, so the data is never only a picture. The chart itself is an image with a summary that is built from the data (\`aria-label\` overrides it).

            The chart is a focus stop. Use the arrow keys to move from point to point (or from slice to slice), \`Home\` and \`End\` to jump to the first and last, and \`Escape\` to hide the tooltip. Pointer hover shows the same tooltip. Motion is removed for users who prefer reduced motion.

            > Write a caption on every table: it becomes the start of the summary.
            `,
            `
            A tabela continua no DOM. Depois que o gráfico é desenhado, a tabela fica visualmente oculta, mas leitores de tela continuam lendo, então os dados nunca são só uma imagem. O gráfico em si é uma imagem com um resumo gerado a partir dos dados (\`aria-label\` o substitui).

            O gráfico recebe foco. Use as setas para ir de ponto em ponto (ou de fatia em fatia), \`Home\` e \`End\` para ir ao primeiro e ao último, e \`Escape\` para esconder o tooltip. Passar o ponteiro mostra o mesmo tooltip. A animação some para quem prefere movimento reduzido.

            > Escreva uma legenda (\`caption\`) em toda tabela: ela vira o começo do resumo.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
