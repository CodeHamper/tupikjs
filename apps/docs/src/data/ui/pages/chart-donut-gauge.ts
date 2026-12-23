import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Rosca, pizza, medidor, minigráficos em cartões de indicador e um painel de exemplo. */
const page: UiDocPage = {
  slug: 'chart-donut-gauge',
  group: 'charts',
  order: 4,
  title: l('Donut, gauge and sparkline', 'Rosca, medidor e minigráfico'),
  description: l(
    'Shares of a whole, progress toward a goal, trends in stat cards, and a complete dashboard built from the parts.',
    'Partes de um todo, progresso até uma meta, tendências em cartões de indicador e um painel completo montado a partir das peças.',
  ),
  sections: [
    {
      id: 'donut',
      title: l('Donut and pie', 'Rosca e pizza'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use a donut for the share of a whole with a few parts. The first column holds the slice names and the second the amounts; the slices are sized by their share, and the total goes in the centre (set it with `label`). `type="pie"` draws the same data without the hole. Each slice gets its own color from the scale, in table order, and the legend lists slices with their percentages.',
            'Use a rosca para mostrar as partes de um todo quando são poucas. A primeira coluna traz os nomes das fatias e a segunda os valores; as fatias são proporcionais, e o total vai no centro (defina com `label`). `type="pie"` desenha os mesmos dados sem o buraco. Cada fatia recebe a própria cor da escala, na ordem da tabela, e a legenda lista as fatias com suas porcentagens.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <tk-chart type="donut" label="Total" format="compact" height="260">
    <table>
      <caption>Sales by channel</caption>
      <thead><tr><th scope="col">Channel</th><th scope="col">Sales</th></tr></thead>
      <tbody>
        <tr><th scope="row">Online store</th><td>46200</td></tr>
        <tr><th scope="row">Marketplace</th><td>28100</td></tr>
        <tr><th scope="row">Retail</th><td>15400</td></tr>
        <tr><th scope="row">Partners</th><td>7300</td></tr>
      </tbody>
    </table>
  </tk-chart>
  <tk-chart type="pie" height="260">
    <table>
      <caption>Tickets by priority</caption>
      <thead><tr><th scope="col">Priority</th><th scope="col">Tickets</th></tr></thead>
      <tbody>
        <tr><th scope="row">Low</th><td>120</td></tr>
        <tr><th scope="row">Medium</th><td>64</td></tr>
        <tr><th scope="row">High</th><td>22</td></tr>
      </tbody>
    </table>
  </tk-chart>
</div>`,
            `
<div class="grid-auto">
  <tk-chart type="donut" label="Total" format="compact" height="260">
    <table>
      <caption>Vendas por canal</caption>
      <thead><tr><th scope="col">Canal</th><th scope="col">Vendas</th></tr></thead>
      <tbody>
        <tr><th scope="row">Loja online</th><td>46200</td></tr>
        <tr><th scope="row">Marketplace</th><td>28100</td></tr>
        <tr><th scope="row">Varejo</th><td>15400</td></tr>
        <tr><th scope="row">Parceiros</th><td>7300</td></tr>
      </tbody>
    </table>
  </tk-chart>
  <tk-chart type="pie" height="260">
    <table>
      <caption>Chamados por prioridade</caption>
      <thead><tr><th scope="col">Prioridade</th><th scope="col">Chamados</th></tr></thead>
      <tbody>
        <tr><th scope="row">Baixa</th><td>120</td></tr>
        <tr><th scope="row">Média</th><td>64</td></tr>
        <tr><th scope="row">Alta</th><td>22</td></tr>
      </tbody>
    </table>
  </tk-chart>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'gauge',
      title: l('Gauge', 'Medidor'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A gauge shows one value between `min` and `max` (0 and 100 by default). Give it the value with `value`, and a `label` to say what it measures. Values outside the limits stop at the end of the arc.',
            'Um medidor mostra um valor entre `min` e `max` (0 e 100 por padrão). Informe o valor com `value` e um `label` para dizer o que ele mede. Valores fora dos limites ficam travados na ponta do arco.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <tk-chart type="gauge" value="72" label="of the monthly goal" height="180"></tk-chart>
  <tk-chart type="gauge" value="18" min="0" max="40" label="open incidents" colors="danger" height="180"></tk-chart>
</div>`,
            `
<div class="grid-auto">
  <tk-chart type="gauge" value="72" label="da meta mensal" height="180"></tk-chart>
  <tk-chart type="gauge" value="18" min="0" max="40" label="incidentes abertos" colors="danger" height="180"></tk-chart>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'sparkline',
      title: l('Sparkline in stat cards', 'Minigráfico em cartões de indicador'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`<tk-sparkline>` is a line with no axes, sized to sit under a number. Give it the values in a `values` attribute or a table, and add `area` to fill it. It ends with a dot on the last value and keeps the same tooltip and keyboard behavior as the big charts.',
            '`<tk-sparkline>` é uma linha sem eixos, dimensionada para ficar abaixo de um número. Informe os valores no atributo `values` ou em uma tabela, e adicione `area` para preenchê-la. Ela termina com um ponto no último valor e tem o mesmo tooltip e o mesmo comportamento de teclado dos gráficos grandes.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <div class="card card-body stat">
    <span class="stat-label">Revenue</span>
    <span class="stat-value">$26.1K</span>
    <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+12%</span> vs last month</span>
    <tk-sparkline values="18, 19, 17, 22, 24, 26" height="44" area></tk-sparkline>
  </div>
  <div class="card card-body stat">
    <span class="stat-label">Churn</span>
    <span class="stat-value">2.1%</span>
    <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">-0.4 pt</span> vs last month</span>
    <tk-sparkline values="3.1, 2.9, 2.8, 2.6, 2.4, 2.1" height="44"></tk-sparkline>
  </div>
</div>`,
            `
<div class="grid-auto">
  <div class="card card-body stat">
    <span class="stat-label">Receita</span>
    <span class="stat-value">R$ 26,1 mil</span>
    <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+12%</span> em relação ao mês passado</span>
    <tk-sparkline values="18, 19, 17, 22, 24, 26" height="44" area></tk-sparkline>
  </div>
  <div class="card card-body stat">
    <span class="stat-label">Cancelamentos</span>
    <span class="stat-value">2,1%</span>
    <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">-0,4 p.p.</span> em relação ao mês passado</span>
    <tk-sparkline values="3.1, 2.9, 2.8, 2.6, 2.4, 2.1" height="44"></tk-sparkline>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'dashboard',
      title: l('Dashboard example', 'Exemplo de painel'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A complete panel built only from core classes (`card`, `stat`, `grid-auto`, `stack`) and four charts. Resize the window to see the grid fall into one column.',
            'Um painel completo montado só com classes do core (`card`, `stat`, `grid-auto`, `stack`) e quatro gráficos. Redimensione a janela para ver a grade virar uma coluna.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 1240,
          html: l(
            `
<main class="stack p-5">
  <div class="cluster cluster-between">
    <div>
      <h2 class="card-title">Store overview</h2>
      <p class="card-description">Last six months, all channels</p>
    </div>
    <span class="badge">Updated today</span>
  </div>
  <div class="grid-auto">
    <div class="card card-body stat">
      <span class="stat-label">Revenue</span>
      <span class="stat-value">$26.1K</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+12%</span></span>
      <tk-sparkline values="18, 19, 17, 22, 24, 26" height="40" area></tk-sparkline>
    </div>
    <div class="card card-body stat">
      <span class="stat-label">Active customers</span>
      <span class="stat-value">1,284</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+5%</span></span>
      <tk-sparkline values="1040, 1090, 1110, 1190, 1240, 1284" height="40"></tk-sparkline>
    </div>
    <div class="card card-body stat">
      <span class="stat-label">Average ticket</span>
      <span class="stat-value">$84.20</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="bad">-3%</span></span>
      <tk-sparkline values="90, 88, 91, 86, 85, 84" height="40"></tk-sparkline>
    </div>
  </div>
  <div class="grid-auto">
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Revenue</h3>
        <span class="chart-card-meta">USD, monthly</span>
      </div>
      <tk-chart type="area" format="compact" currency="USD" height="220">
        <table>
          <caption>Revenue per month</caption>
          <thead><tr><th scope="col">Month</th><th scope="col">Revenue</th></tr></thead>
          <tbody>
            <tr><th scope="row">2026-01</th><td>18400</td></tr>
            <tr><th scope="row">2026-02</th><td>19850</td></tr>
            <tr><th scope="row">2026-03</th><td>17900</td></tr>
            <tr><th scope="row">2026-04</th><td>22300</td></tr>
            <tr><th scope="row">2026-05</th><td>24750</td></tr>
            <tr><th scope="row">2026-06</th><td>26100</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Sales by channel</h3>
        <span class="chart-card-meta">Share of revenue</span>
      </div>
      <tk-chart type="donut" label="Total" format="compact" height="220">
        <table>
          <caption>Sales by channel</caption>
          <thead><tr><th scope="col">Channel</th><th scope="col">Sales</th></tr></thead>
          <tbody>
            <tr><th scope="row">Online store</th><td>46200</td></tr>
            <tr><th scope="row">Marketplace</th><td>28100</td></tr>
            <tr><th scope="row">Retail</th><td>15400</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Orders by weekday</h3>
        <span class="chart-card-meta">Last 4 weeks</span>
      </div>
      <tk-chart type="bar" height="220">
        <table>
          <caption>Orders by weekday</caption>
          <thead><tr><th scope="col">Day</th><th scope="col">Orders</th></tr></thead>
          <tbody>
            <tr><th scope="row">Mon</th><td>38</td></tr>
            <tr><th scope="row">Tue</th><td>52</td></tr>
            <tr><th scope="row">Wed</th><td>47</td></tr>
            <tr><th scope="row">Thu</th><td>61</td></tr>
            <tr><th scope="row">Fri</th><td>74</td></tr>
            <tr><th scope="row">Sat</th><td>69</td></tr>
            <tr><th scope="row">Sun</th><td>26</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Monthly goal</h3>
        <span class="chart-card-meta">June</span>
      </div>
      <tk-chart type="gauge" value="72" label="of the goal" height="200"></tk-chart>
    </section>
  </div>
</main>`,
            `
<main class="stack p-5">
  <div class="cluster cluster-between">
    <div>
      <h2 class="card-title">Visão geral da loja</h2>
      <p class="card-description">Últimos seis meses, todos os canais</p>
    </div>
    <span class="badge">Atualizado hoje</span>
  </div>
  <div class="grid-auto">
    <div class="card card-body stat">
      <span class="stat-label">Receita</span>
      <span class="stat-value">R$ 26,1 mil</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+12%</span></span>
      <tk-sparkline values="18, 19, 17, 22, 24, 26" height="40" area></tk-sparkline>
    </div>
    <div class="card card-body stat">
      <span class="stat-label">Clientes ativos</span>
      <span class="stat-value">1.284</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="up" data-tone="good">+5%</span></span>
      <tk-sparkline values="1040, 1090, 1110, 1190, 1240, 1284" height="40"></tk-sparkline>
    </div>
    <div class="card card-body stat">
      <span class="stat-label">Ticket médio</span>
      <span class="stat-value">R$ 84,20</span>
      <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="bad">-3%</span></span>
      <tk-sparkline values="90, 88, 91, 86, 85, 84" height="40"></tk-sparkline>
    </div>
  </div>
  <div class="grid-auto">
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Receita</h3>
        <span class="chart-card-meta">BRL, mensal</span>
      </div>
      <tk-chart type="area" format="compact" currency="BRL" height="220">
        <table>
          <caption>Receita por mês</caption>
          <thead><tr><th scope="col">Mês</th><th scope="col">Receita</th></tr></thead>
          <tbody>
            <tr><th scope="row">2026-01</th><td>18400</td></tr>
            <tr><th scope="row">2026-02</th><td>19850</td></tr>
            <tr><th scope="row">2026-03</th><td>17900</td></tr>
            <tr><th scope="row">2026-04</th><td>22300</td></tr>
            <tr><th scope="row">2026-05</th><td>24750</td></tr>
            <tr><th scope="row">2026-06</th><td>26100</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Vendas por canal</h3>
        <span class="chart-card-meta">Parte da receita</span>
      </div>
      <tk-chart type="donut" label="Total" format="compact" height="220">
        <table>
          <caption>Vendas por canal</caption>
          <thead><tr><th scope="col">Canal</th><th scope="col">Vendas</th></tr></thead>
          <tbody>
            <tr><th scope="row">Loja online</th><td>46200</td></tr>
            <tr><th scope="row">Marketplace</th><td>28100</td></tr>
            <tr><th scope="row">Varejo</th><td>15400</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Pedidos por dia da semana</h3>
        <span class="chart-card-meta">Últimas 4 semanas</span>
      </div>
      <tk-chart type="bar" height="220">
        <table>
          <caption>Pedidos por dia da semana</caption>
          <thead><tr><th scope="col">Dia</th><th scope="col">Pedidos</th></tr></thead>
          <tbody>
            <tr><th scope="row">Seg</th><td>38</td></tr>
            <tr><th scope="row">Ter</th><td>52</td></tr>
            <tr><th scope="row">Qua</th><td>47</td></tr>
            <tr><th scope="row">Qui</th><td>61</td></tr>
            <tr><th scope="row">Sex</th><td>74</td></tr>
            <tr><th scope="row">Sáb</th><td>69</td></tr>
            <tr><th scope="row">Dom</th><td>26</td></tr>
          </tbody>
        </table>
      </tk-chart>
    </section>
    <section class="card chart-card">
      <div class="chart-card-head">
        <h3 class="chart-card-title">Meta do mês</h3>
        <span class="chart-card-meta">Junho</span>
      </div>
      <tk-chart type="gauge" value="72" label="da meta" height="200"></tk-chart>
    </section>
  </div>
</main>`,
          ),
        },
      ],
    },
  ],
};

export default page;
