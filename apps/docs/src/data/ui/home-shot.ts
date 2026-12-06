import { l, type Localized } from '../i18n';

/** Dados do painel de vitrine do herói (/ui/). Produto fictício, números redondos. */
interface ShotStat {
  label: Localized;
  value: number;
  decimals: number;
  prefix: string;
  suffix: string;
  delta: string;
  trend: 'up' | 'down';
  spark: readonly number[];
}

export const shot = {
  nav: [
    { icon: 'layout', label: l('Overview', 'Visão geral') },
    { icon: 'chart-line', label: l('Reports', 'Relatórios') },
    { icon: 'users', label: l('Customers', 'Clientes') },
    { icon: 'credit-card', label: l('Billing', 'Cobrança') },
    { icon: 'settings', label: l('Settings', 'Configurações') },
  ],
  stats: [
    { label: l('Revenue', 'Receita'), value: 48250, decimals: 0, prefix: '$', suffix: '', delta: '+12.4%', trend: 'up', spark: [12, 18, 15, 22, 21, 27, 31] },
    { label: l('Active users', 'Usuários ativos'), value: 3912, decimals: 0, prefix: '', suffix: '', delta: '+8.1%', trend: 'up', spark: [30, 28, 34, 33, 38, 41, 44] },
    { label: l('Churn', 'Cancelamentos'), value: 2.1, decimals: 1, prefix: '', suffix: '%', delta: '-0.4%', trend: 'down', spark: [9, 8, 8, 7, 6, 6, 5] },
  ] satisfies readonly ShotStat[],
  chart: {
    title: l('Visits and sales', 'Visitas e vendas'),
    month: l('Month', 'Mês'),
    series: [l('Visits', 'Visitas'), l('Sales', 'Vendas')],
    rows: [
      { month: l('Jan', 'Jan'), values: [1200, 340] },
      { month: l('Feb', 'Fev'), values: [1850, 520] },
      { month: l('Mar', 'Mar'), values: [1640, 480] },
      { month: l('Apr', 'Abr'), values: [2210, 690] },
      { month: l('May', 'Mai'), values: [2480, 760] },
      { month: l('Jun', 'Jun'), values: [2950, 910] },
    ],
  },
} as const;
