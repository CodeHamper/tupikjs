import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Linhas e áreas: séries, empilhamento, curva e formato dos valores. */
const page: UiDocPage = {
  slug: 'chart-line-area',
  group: 'charts',
  order: 2,
  title: l('Line and area charts', 'Gráficos de linha e área'),
  description: l(
    'Trends over time with one or more series, smooth curves, gradient areas and stacked totals.',
    'Tendências no tempo com uma ou mais séries, curvas suaves, áreas com gradiente e totais empilhados.',
  ),
  sections: [
    {
      id: 'line',
      title: l('Line', 'Linha'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Each further column is a line. The first column is the x axis: dates written as `2026-03` or `2026-03-14` are shown in the reader\'s language (`Mar 2026`, or `março de 2026` in the tooltip). The y axis gets round ticks that always include the data range; lines do not have to start at zero. Use `data-dash="dashed"` or `"dotted"` on a series header for a distinct line pattern, `data-axis="right"` for a secondary axis, and `value-labels` on the chart to show formatted values beside points.',
            'Cada coluna seguinte vira uma linha. A primeira coluna é o eixo x: datas escritas como `2026-03` ou `2026-03-14` aparecem no idioma de quem lê (`mar 2026`, ou `março de 2026` no tooltip). O eixo y usa marcas redondas que sempre incluem o intervalo dos dados; as linhas não precisam começar em zero. Use `data-dash="dashed"` ou `"dotted"` no cabeçalho de uma série para um padrão de linha distinto, `data-axis="right"` para um eixo secundário, e `value-labels` no gráfico para mostrar valores formatados junto aos pontos.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="line" height="280">
  <table>
    <caption>Revenue and costs, first half</caption>
    <thead>
      <tr><th scope="col">Month</th><th scope="col">Revenue</th><th scope="col">Costs</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>18400</td><td>12100</td></tr>
      <tr><th scope="row">2026-02</th><td>19850</td><td>12600</td></tr>
      <tr><th scope="row">2026-03</th><td>17900</td><td>13900</td></tr>
      <tr><th scope="row">2026-04</th><td>22300</td><td>14200</td></tr>
      <tr><th scope="row">2026-05</th><td>24750</td><td>14800</td></tr>
      <tr><th scope="row">2026-06</th><td>26100</td><td>15300</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="line" height="280">
  <table>
    <caption>Receita e custos, primeiro semestre</caption>
    <thead>
      <tr><th scope="col">Mês</th><th scope="col">Receita</th><th scope="col">Custos</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>18400</td><td>12100</td></tr>
      <tr><th scope="row">2026-02</th><td>19850</td><td>12600</td></tr>
      <tr><th scope="row">2026-03</th><td>17900</td><td>13900</td></tr>
      <tr><th scope="row">2026-04</th><td>22300</td><td>14200</td></tr>
      <tr><th scope="row">2026-05</th><td>24750</td><td>14800</td></tr>
      <tr><th scope="row">2026-06</th><td>26100</td><td>15300</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            'Empty cells are gaps: the line stops and starts again at the next value. Use `curve="linear"` to connect points with straight segments, which suits data measured at irregular times.',
            'Células vazias são lacunas: a linha para e recomeça no próximo valor. Use `curve="linear"` para ligar os pontos com segmentos retos, o que é adequado para dados medidos em horários irregulares.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="line" curve="linear" height="220">
  <table>
    <caption>Response time per deploy (ms)</caption>
    <thead><tr><th scope="col">Deploy</th><th scope="col">p95</th></tr></thead>
    <tbody>
      <tr><th scope="row">#101</th><td>412</td></tr>
      <tr><th scope="row">#102</th><td>388</td></tr>
      <tr><th scope="row">#103</th><td></td></tr>
      <tr><th scope="row">#104</th><td>301</td></tr>
      <tr><th scope="row">#105</th><td>279</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="line" curve="linear" height="220">
  <table>
    <caption>Tempo de resposta por deploy (ms)</caption>
    <thead><tr><th scope="col">Deploy</th><th scope="col">p95</th></tr></thead>
    <tbody>
      <tr><th scope="row">#101</th><td>412</td></tr>
      <tr><th scope="row">#102</th><td>388</td></tr>
      <tr><th scope="row">#103</th><td></td></tr>
      <tr><th scope="row">#104</th><td>301</td></tr>
      <tr><th scope="row">#105</th><td>279</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
      ],
    },
    {
      id: 'area',
      title: l('Area', 'Área'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`type="area"` fills under each line with a soft gradient, and always starts at zero so the size of the area is honest. With `stacked`, each series sits on top of the previous one, and the top edge is the total.',
            '`type="area"` preenche a área sob cada linha com um gradiente suave, e sempre começa no zero para que o tamanho da área seja honesto. Com `stacked`, cada série fica sobre a anterior, e a borda superior é o total.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="area" stacked height="280" format="compact">
  <table>
    <caption>Sessions by channel</caption>
    <thead>
      <tr><th scope="col">Week</th><th scope="col">Search</th><th scope="col">Social</th><th scope="col">Email</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">2026-W10</th><td>4200</td><td>1800</td><td>900</td></tr>
      <tr><th scope="row">2026-W11</th><td>4550</td><td>2100</td><td>880</td></tr>
      <tr><th scope="row">2026-W12</th><td>4300</td><td>2650</td><td>1020</td></tr>
      <tr><th scope="row">2026-W13</th><td>5120</td><td>2400</td><td>1150</td></tr>
      <tr><th scope="row">2026-W14</th><td>5480</td><td>3050</td><td>1240</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="area" stacked height="280" format="compact">
  <table>
    <caption>Sessões por canal</caption>
    <thead>
      <tr><th scope="col">Semana</th><th scope="col">Busca</th><th scope="col">Redes</th><th scope="col">E-mail</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">2026-W10</th><td>4200</td><td>1800</td><td>900</td></tr>
      <tr><th scope="row">2026-W11</th><td>4550</td><td>2100</td><td>880</td></tr>
      <tr><th scope="row">2026-W12</th><td>4300</td><td>2650</td><td>1020</td></tr>
      <tr><th scope="row">2026-W13</th><td>5120</td><td>2400</td><td>1150</td></tr>
      <tr><th scope="row">2026-W14</th><td>5480</td><td>3050</td><td>1240</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
      ],
    },
    {
      id: 'format',
      title: l('Values and currency', 'Valores e moeda'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`format="compact"` writes 12.5K on the axis and in the tooltip, `format="currency"` uses the `currency` code, and the locale of the page sets the separators. This example uses USD in English and BRL in Portuguese.',
            '`format="compact"` escreve 12,5 mil no eixo e no tooltip, `format="currency"` usa o código definido em `currency`, e o idioma da página define os separadores. Este exemplo usa USD em inglês e BRL em português.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="line" format="currency" currency="USD" height="240">
  <table>
    <caption>Monthly recurring revenue</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">MRR</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>8200</td></tr>
      <tr><th scope="row">2026-02</th><td>8950</td></tr>
      <tr><th scope="row">2026-03</th><td>9400</td></tr>
      <tr><th scope="row">2026-04</th><td>10250</td></tr>
      <tr><th scope="row">2026-05</th><td>11100</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="line" format="currency" currency="BRL" height="240">
  <table>
    <caption>Receita recorrente mensal</caption>
    <thead><tr><th scope="col">Mês</th><th scope="col">MRR</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>8200</td></tr>
      <tr><th scope="row">2026-02</th><td>8950</td></tr>
      <tr><th scope="row">2026-03</th><td>9400</td></tr>
      <tr><th scope="row">2026-04</th><td>10250</td></tr>
      <tr><th scope="row">2026-05</th><td>11100</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
      ],
    },
  ],
};

export default page;
