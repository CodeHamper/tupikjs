import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Barras: verticais, horizontais, agrupadas, empilhadas e com valores negativos. */
const page: UiDocPage = {
  slug: 'chart-bar',
  group: 'charts',
  order: 3,
  title: l('Bar charts', 'Gráficos de barra'),
  description: l(
    'Compare categories with vertical or horizontal bars, grouped or stacked, with negatives drawn below the axis.',
    'Compare categorias com barras verticais ou horizontais, agrupadas ou empilhadas, com valores negativos abaixo do eixo.',
  ),
  sections: [
    {
      id: 'vertical',
      title: l('Vertical', 'Vertical'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The default bar chart is vertical and starts at zero. Each category gets a band; several series sit side by side inside it. Use it when the labels are short and in a natural order. Add `value-labels` to write formatted values at the bar ends, and `data-type="line"` or `"area"` on a series header to mix a trend line into the bars (see the [Charts overview](/ui/docs/charts/#mixed)).',
            'O gráfico de barras padrão é vertical e começa no zero. Cada categoria recebe uma faixa; várias séries ficam lado a lado dentro dela. Use quando os rótulos são curtos e têm uma ordem natural. Adicione `value-labels` para escrever valores formatados nas pontas das barras, e `data-type="line"` ou `"area"` no cabeçalho de uma série para misturar uma linha de tendência nas barras (veja a [visão geral de gráficos](/ui/docs/charts/#mixed)).',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="bar" height="260">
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
</tk-chart>`,
            `
<tk-chart type="bar" height="260">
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
</tk-chart>`,
          ),
        },
      ],
    },
    {
      id: 'horizontal',
      title: l('Horizontal', 'Horizontal'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `layout="horizontal"` for long category names: the labels sit on the left and get the room they need. The ranking reads from top to bottom in table order.',
            'Use `layout="horizontal"` para nomes de categoria longos: os rótulos ficam à esquerda e ganham o espaço que precisam. O ranking se lê de cima para baixo, na ordem da tabela.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="bar" layout="horizontal" height="260" format="compact">
  <table>
    <caption>Revenue by product line</caption>
    <thead><tr><th scope="col">Product line</th><th scope="col">Revenue</th></tr></thead>
    <tbody>
      <tr><th scope="row">Subscriptions</th><td>182000</td></tr>
      <tr><th scope="row">Professional services</th><td>96500</td></tr>
      <tr><th scope="row">Training</th><td>41200</td></tr>
      <tr><th scope="row">Marketplace fees</th><td>28700</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="bar" layout="horizontal" height="260" format="compact">
  <table>
    <caption>Receita por linha de produto</caption>
    <thead><tr><th scope="col">Linha de produto</th><th scope="col">Receita</th></tr></thead>
    <tbody>
      <tr><th scope="row">Assinaturas</th><td>182000</td></tr>
      <tr><th scope="row">Serviços profissionais</th><td>96500</td></tr>
      <tr><th scope="row">Treinamentos</th><td>41200</td></tr>
      <tr><th scope="row">Taxas de marketplace</th><td>28700</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
      ],
    },
    {
      id: 'grouped-stacked',
      title: l('Grouped and stacked', 'Agrupadas e empilhadas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Several series are grouped by default, so each one can be compared with its own bar. Add `stacked` to put them on top of each other when the total is what matters. Negative values go below the axis in both modes.',
            'Várias séries são agrupadas por padrão, então cada uma pode ser comparada com a própria barra. Adicione `stacked` para empilhá-las quando o total importar. Valores negativos descem abaixo do eixo nos dois modos.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="bar" height="280" colors="brand accent">
  <table>
    <caption>Tickets opened and closed</caption>
    <thead><tr><th scope="col">Week</th><th scope="col">Opened</th><th scope="col">Closed</th></tr></thead>
    <tbody>
      <tr><th scope="row">W1</th><td>42</td><td>38</td></tr>
      <tr><th scope="row">W2</th><td>35</td><td>41</td></tr>
      <tr><th scope="row">W3</th><td>51</td><td>44</td></tr>
      <tr><th scope="row">W4</th><td>29</td><td>47</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="bar" height="280" colors="brand accent">
  <table>
    <caption>Chamados abertos e fechados</caption>
    <thead><tr><th scope="col">Semana</th><th scope="col">Abertos</th><th scope="col">Fechados</th></tr></thead>
    <tbody>
      <tr><th scope="row">S1</th><td>42</td><td>38</td></tr>
      <tr><th scope="row">S2</th><td>35</td><td>41</td></tr>
      <tr><th scope="row">S3</th><td>51</td><td>44</td></tr>
      <tr><th scope="row">S4</th><td>29</td><td>47</td></tr>
    </tbody>
  </table>
</tk-chart>`,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<tk-chart type="bar" stacked height="280">
  <table>
    <caption>Cash flow by category</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">Sales</th><th scope="col">Refunds</th><th scope="col">Fees</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>5200</td><td>-400</td><td>-310</td></tr>
      <tr><th scope="row">2026-02</th><td>6100</td><td>-250</td><td>-365</td></tr>
      <tr><th scope="row">2026-03</th><td>4800</td><td>-900</td><td>-288</td></tr>
      <tr><th scope="row">2026-04</th><td>7300</td><td>-520</td><td>-438</td></tr>
    </tbody>
  </table>
</tk-chart>`,
            `
<tk-chart type="bar" stacked height="280">
  <table>
    <caption>Fluxo de caixa por categoria</caption>
    <thead><tr><th scope="col">Mês</th><th scope="col">Vendas</th><th scope="col">Estornos</th><th scope="col">Taxas</th></tr></thead>
    <tbody>
      <tr><th scope="row">2026-01</th><td>5200</td><td>-400</td><td>-310</td></tr>
      <tr><th scope="row">2026-02</th><td>6100</td><td>-250</td><td>-365</td></tr>
      <tr><th scope="row">2026-03</th><td>4800</td><td>-900</td><td>-288</td></tr>
      <tr><th scope="row">2026-04</th><td>7300</td><td>-520</td><td>-438</td></tr>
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
