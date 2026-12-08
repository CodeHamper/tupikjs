import { useEffect, useRef, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { T } from '../components/shell/T.js';

type Lang = 'en' | 'pt-BR';
type ChartType = 'bar' | 'line' | 'area';

/** Tipos que o `<tk-chart>` desenha a partir da mesma tabela. */
const TYPES = [
  { id: 'bar', en: 'Bars', pt: 'Barras' },
  { id: 'line', en: 'Line', pt: 'Linha' },
  { id: 'area', en: 'Area', pt: 'Área' },
] as const satisfies readonly { readonly id: ChartType; readonly en: string; readonly pt: string }[];

const MONTHS = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];

interface Dataset {
  readonly delivered: readonly number[];
  readonly returned: readonly number[];
}

/** Dois conjuntos de números: trocar o conjunto muda as linhas da tabela e o gráfico é desenhado de novo. */
const DATASETS: readonly Dataset[] = [
  { delivered: [42, 51, 47, 63, 58, 71], returned: [3, 5, 4, 6, 2, 7] },
  { delivered: [30, 38, 52, 49, 66, 60], returned: [6, 4, 9, 5, 8, 3] },
];

const HEADERS: Readonly<Record<Lang, { readonly month: string; readonly delivered: string; readonly returned: string; readonly label: string }>> = {
  en: { month: 'Month', delivered: 'Delivered', returned: 'Returned', label: 'Orders per month' },
  'pt-BR': { month: 'Mês', delivered: 'Entregues', returned: 'Devolvidas', label: 'Pedidos por mês' },
};

/** Monta o `<tk-chart>` com a sua tabela. Só recebe números e textos fixos do código, nada digitado pelo visitante. */
function buildChart(lang: Lang, type: ChartType, rows: Dataset): HTMLElement {
  const head = HEADERS[lang];
  const chart = document.createElement('tk-chart');
  chart.setAttribute('type', type);
  chart.setAttribute('label', head.label);
  chart.setAttribute('height', '260');
  chart.setAttribute('legend', '');
  const body = MONTHS.map((month, position) => `<tr><td>${month}</td><td>${rows.delivered[position]}</td><td>${rows.returned[position]}</td></tr>`).join('');
  chart.innerHTML = `<table><thead><tr><th>${head.month}</th><th>${head.delivered}</th><th>${head.returned}</th></tr></thead><tbody>${body}</tbody></table>`;
  return chart;
}

/**
 * Um gráfico por idioma (o CSS mostra o da língua da página, como o <T>). Preact só possui o contêiner vazio: o elemento
 * e a tabela são montados à mão, porque o <tk-chart> acrescenta os próprios nós e a reconciliação do Preact os removeria.
 */
function SalesChart({ lang, type, rows }: { readonly lang: Lang; readonly type: ChartType; readonly rows: Dataset }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = host.current;
    if (!target) return;
    // Os dois idiomas trocam o elemento inteiro: é o redesenho pedido, e o tk-chart desenha de novo sozinho.
    void import('@tupik/ui-charts').then(() => target.replaceChildren(buildChart(lang, type, rows)));
  }, [lang, type, rows]);
  return <div ref={host} lang={lang} class="charts-demo__chart" />;
}

/** Troca o tipo do gráfico e os dados da mesma tabela; o `<tk-chart>` é remontado com a nova tabela e redesenha. */
function ChartsDemo() {
  const [type, setType] = useState<ChartType>('bar');
  const [dataset, setDataset] = useState(0);
  const rows = DATASETS[dataset] ?? DATASETS[0];
  if (!rows) return null;

  return (
    <div class="pkg-demo charts-demo">
      <div class="charts-demo__toolbar">
        <div class="charts-demo__chips" role="group" aria-label="Chart type" data-aria-en="Chart type" data-aria-pt="Tipo de gráfico">
          {TYPES.map((item) => (
            <button type="button" class="btn btn-sm" aria-pressed={item.id === type} onClick={() => setType(item.id)} key={item.id}>
              <T en={item.en} pt={item.pt} />
            </button>
          ))}
        </div>
        <button type="button" class="btn btn-sm" onClick={() => setDataset((current) => (current + 1) % DATASETS.length)}>
          <T en="Change the data" pt="Trocar os dados" />
        </button>
      </div>

      <div class="charts-demo__stage">
        <SalesChart lang="en" type={type} rows={rows} />
        <SalesChart lang="pt-BR" type={type} rows={rows} />
      </div>
    </div>
  );
}

export default island('charts-demo', ChartsDemo, { hydrate: 'visible' });
