import { BENCHMARK, BENCHMARK_RESULTS, type BenchmarkResult } from '@site-data/benchmark-results';
import { l, type Localized } from '@site-data/i18n';
import { REPO_URL, VERSION } from '@site-data/site';
import { DRIVERS, MEASURED, ROUTER, commitUrl, driversMethod, kilobytes, nanoseconds, thousands, type DriverResult } from '@site-data/tupik-measurements';
import { isOutdated, timesAsMuch } from '../../lib/benchmark-charts.js';
import { bilingual } from '../../lib/numbers.js';
import { T } from '../shell/T.js';
import { BarChart, DirectionTag, type BarChartRow, type Direction } from './BarChart.js';

/** `values` in the page language, joined into one text. */
const text = (template: (format: (value: number) => string) => string): Localized =>
  l(template((value) => bilingual(value).en), template((value) => bilingual(value).pt));

const ms = (value: number): Localized => text((n) => `${n(value)} ms`);
const requests = ({ reqPerSec }: DriverResult): Localized => {
  const { en, pt } = thousands(reqPerSec);
  return l(`${en} req/s`, `${pt} req/s`);
};

function resultOf(id: BenchmarkResult['id']): BenchmarkResult {
  const result = BENCHMARK_RESULTS.find((entry) => entry.id === id);
  if (result === undefined) throw new Error(`No benchmark result for ${id}`);
  return result;
}

const tupik = resultOf('tupik');
const astro = resultOf('astro');
const next = resultOf('next');
const cold = ({ buildMs }: BenchmarkResult): number => buildMs[0] ?? Number.NaN;
const testedCore = BENCHMARK.tupik.find((item) => item.name === '@tupik/core')?.version ?? '';

/** Says that the numbers are of an older Tupik as soon as a release moves past the one measured. */
function ReleaseNote({ measured }: { readonly measured: string }) {
  if (!isOutdated(measured, VERSION)) return null;
  return (
    <p class="bench-note" data-outdated={measured}>
      <T
        en={`Measured on Tupik ${measured}. The current release is ${VERSION}, and these numbers were not measured again on it.`}
        pt={`Medido no Tupik ${measured}. A versão atual é a ${VERSION}, e estes números não foram medidos de novo nela.`}
      />
    </p>
  );
}

interface Verdict {
  readonly href: string;
  readonly label: Localized;
  readonly value: Localized;
  readonly direction: Direction;
  readonly context: Localized;
}

const VERDICTS: readonly Verdict[] = [
  {
    href: '#build',
    label: l(`Cold build, ${BENCHMARK.pages} pages`, `Build frio, ${BENCHMARK.pages} páginas`),
    value: ms(cold(tupik)),
    direction: 'lower',
    context: text((n) => `Astro ${n(cold(astro))} ms · Next.js ${n(cold(next))} ms`),
  },
  {
    href: '#build',
    label: l('Site output, uncompressed', 'Saída do site, sem compressão'),
    value: kilobytes(tupik.bytes.total),
    direction: 'lower',
    context: l(
      `Astro ${kilobytes(astro.bytes.total).en} · Next.js ${kilobytes(next.bytes.total).en}`,
      `Astro ${kilobytes(astro.bytes.total).pt} · Next.js ${kilobytes(next.bytes.total).pt}`,
    ),
  },
  {
    href: '#http',
    label: l('GET JSON on Node.js, 1 process', 'GET JSON no Node.js, 1 processo'),
    value: requests(DRIVERS.node.get),
    direction: 'higher',
    context: l('Tupik only, no other framework in this run', 'Só o Tupik, sem outro framework nesta medição'),
  },
  {
    href: '#router',
    label: l('Slowest route kind in the router', 'Tipo de rota mais lento no roteador'),
    value: nanoseconds(ROUTER.gateWorst),
    direction: 'lower',
    context: l('CI fails above 200 ns', 'O CI falha acima de 200 ns'),
  },
];

export function VerdictSection() {
  return (
    <section class="bench-verdict" aria-labelledby="benchmarks-verdict-title">
      <h2 id="benchmarks-verdict-title" class="visually-hidden">
        <T en="At a glance" pt="Em resumo" />
      </h2>
      <p class="bench-verdict__summary" data-verdict>
        <T
          en={`On this site, a cold build takes Astro ${timesAsMuch(cold(astro), cold(tupik))} times as long as Tupik Pages and Next.js ${timesAsMuch(cold(next), cold(tupik))} times. It is one small site on one machine: read the times as an order of magnitude.`}
          pt={`Neste site, o build frio do Astro leva ${bilingual(timesAsMuch(cold(astro), cold(tupik))).pt} vezes o tempo do Tupik Pages, e o do Next.js, ${bilingual(timesAsMuch(cold(next), cold(tupik))).pt} vezes. É um site pequeno em uma máquina: leia os tempos como ordem de grandeza.`}
        />
      </p>
      <ul class="metrics__grid">
        {VERDICTS.map((verdict) => (
          <li class="metric" key={verdict.label.en}>
            <a class="metric__label" href={verdict.href}>
              <T en={verdict.label.en} pt={verdict.label.pt} />
            </a>
            <span class="metric__value">
              <T en={verdict.value.en} pt={verdict.value.pt} />
            </span>
            <DirectionTag direction={verdict.direction} />
            <span class="metric__condition">
              <T en={verdict.context.en} pt={verdict.context.pt} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const BUILDS: readonly { readonly id: string; readonly label: Localized }[] = [
  { id: 'cold', label: l('Build 1 (cold)', 'Build 1 (frio)') },
  { id: 'cached', label: l('Build 2 (cached)', 'Build 2 (com cache)') },
];

const BYTE_ROWS = [
  { key: 'html', label: l('HTML', 'HTML') },
  { key: 'css', label: l('CSS', 'CSS') },
  { key: 'js', label: l('JS', 'JS') },
  { key: 'other', label: l('Other', 'Outros') },
  { key: 'total', label: l('Total', 'Total') },
] as const;

const buildRowsOf = (run: number): readonly BarChartRow[] =>
  BENCHMARK_RESULTS.map((result) => {
    const value = result.buildMs[run] ?? Number.NaN;
    const range = result.buildRangeMs[run] ?? { min: value, max: value };
    return {
      id: result.id,
      label: l(result.label, result.label),
      value,
      range,
      text: ms(value),
      detail: l(`${bilingual(range.min).en} to ${bilingual(range.max).en}`, `${bilingual(range.min).pt} a ${bilingual(range.max).pt}`),
      highlight: result.id === 'tupik',
    };
  });

const OUTPUT_ROWS: readonly BarChartRow[] = BENCHMARK_RESULTS.map((result) => ({
  id: result.id,
  label: l(result.label, result.label),
  value: result.bytes.total,
  text: kilobytes(result.bytes.total),
  detail: result.bytes.js === 0 ? l('no JS', 'sem JS') : l(`${kilobytes(result.bytes.js).en} of JS`, `${kilobytes(result.bytes.js).pt} de JS`),
  highlight: result.id === 'tupik',
}));

const NOTES: readonly Localized[] = [
  l(
    'Astro inlines a stylesheet this small into every page, so it reports 0 bytes of CSS and more HTML.',
    'O Astro embute uma folha de estilo deste tamanho em cada página, por isso mostra 0 bytes de CSS e mais HTML.',
  ),
  l(
    'No page has interactive components. Next.js still ships its runtime (JS) and one RSC payload per page, counted under Other.',
    'Nenhuma página tem componente interativo. O Next.js ainda envia o runtime (JS) e um payload RSC por página, contado em Outros.',
  ),
  l(
    '`next build` type-checks the project as part of the build; the other two commands do not. Each default is kept.',
    'O `next build` faz a checagem de tipos como parte do build; os outros dois comandos não. O padrão de cada um é mantido.',
  ),
];

/** One column per tool, so the three totals fit side by side on a phone. */
function BuildTable() {
  return (
    <div class="downloads-table-wrap" role="region" aria-labelledby="benchmarks-table-title" tabIndex={0}>
      <table class="downloads-table benchmarks-table" aria-labelledby="benchmarks-table-title">
        <thead>
          <tr>
            <th scope="col">
              <T en="Measure" pt="Medida" />
            </th>
            {BENCHMARK_RESULTS.map((result) => (
              <th scope="col" class="downloads-table__num" data-tool={result.id} key={result.id}>
                {result.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr class="benchmarks-table__group">
            <th scope="rowgroup" colSpan={4}>
              <T en="Time, in milliseconds" pt="Tempo, em milissegundos" /> <DirectionTag direction="lower" />
            </th>
          </tr>
          {BUILDS.map((build, run) => (
            <tr key={build.id}>
              <th scope="row">
                <T en={build.label.en} pt={build.label.pt} />
              </th>
              {BENCHMARK_RESULTS.map((result) => (
                <td class="downloads-table__num" key={result.id}>
                  <T {...bilingual(result.buildMs[run] ?? Number.NaN)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tbody>
          <tr class="benchmarks-table__group">
            <th scope="rowgroup" colSpan={4}>
              <T en="Output, in bytes without compression" pt="Saída, em bytes sem compressão" /> <DirectionTag direction="lower" />
            </th>
          </tr>
          {BYTE_ROWS.map((row) => (
            <tr class={row.key === 'total' ? 'benchmarks-table__total' : undefined} key={row.key}>
              <th scope="row">
                <T en={row.label.en} pt={row.label.pt} />
              </th>
              {BENCHMARK_RESULTS.map((result) => (
                <td class="downloads-table__num" key={result.id}>
                  <T {...bilingual(result.bytes[row.key])} />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">
              <T en="Pages written" pt="Páginas escritas" />
            </th>
            {BENCHMARK_RESULTS.map((result) => (
              <td class="downloads-table__num" key={result.id}>
                <T {...bilingual(result.pages)} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function BuildSection() {
  return (
    <section class="downloads-panel" id="build" aria-labelledby="benchmarks-results-title">
      <header class="section-head">
        <h2 id="benchmarks-results-title">
          <T en="Site build" pt="Build do site" />
        </h2>
      </header>
      <p class="bench-lead">
        <T
          en={`The same site, three build tools. ${BENCHMARK.pages} static pages built by Tupik Pages, Astro and Next.js on the same machine, from the same files.`}
          pt={`O mesmo site, três ferramentas de build. ${BENCHMARK.pages} páginas estáticas geradas por Tupik Pages, Astro e Next.js na mesma máquina, a partir dos mesmos arquivos.`}
        />
      </p>
      <p class="benchmarks-tested" data-tupik-tested>
        <strong>
          <T en="Tupik tested" pt="Tupik testado" />
        </strong>
        {BENCHMARK.tupik.map((item) => (
          <code key={item.name}>
            {item.name} {item.version}
          </code>
        ))}
        <a href={`${REPO_URL}/commit/${BENCHMARK.commit}`}>
          <code>commit {BENCHMARK.commit}</code>
        </a>
      </p>
      <p class="benchmarks-tested" data-compared>
        <strong>
          <T en="Compared with" pt="Comparado com" />
        </strong>
        {[astro, next].flatMap((result) =>
          result.versions.map((item) => (
            <code key={item.name}>
              {item.name} {item.version}
            </code>
          )),
        )}
      </p>
      <ReleaseNote measured={testedCore} />
      <div class="bench-charts">
        {BUILDS.map((build, run) => (
          <BarChart id={build.id} title={build.label} direction="lower" rows={buildRowsOf(run)} key={build.id} />
        ))}
        <BarChart id="output" title={l('Site output', 'Saída do site')} direction="lower" rows={OUTPUT_ROWS} />
      </div>
      <p class="bench-key">
        <T
          en={`Bars start at zero, and each chart has its own scale. The bar is the published run; the marked band below the bar and the smaller numbers go from the lowest to the highest of ${BENCHMARK.executions} runs. Sizes were the same in every run.`}
          pt={`As barras começam em zero, e cada gráfico tem a sua escala. A barra é a execução publicada; a faixa marcada abaixo da barra e os números menores vão do menor ao maior valor de ${BENCHMARK.executions} execuções. Os tamanhos foram iguais em todas.`}
        />
      </p>
      <h3 id="benchmarks-table-title" class="bench-subtitle">
        <T en="Every number of the published run" pt="Todos os números da execução publicada" />
      </h3>
      <BuildTable />
      <ul class="benchmarks-list benchmarks-list--notes">
        {NOTES.map((note) => (
          <li key={note.en}>
            <T en={note.en} pt={note.pt} code />
          </li>
        ))}
      </ul>
    </section>
  );
}

const DRIVER_LABELS = [
  { key: 'node', label: l('@tupik/node, 1 process', '@tupik/node, 1 processo') },
  { key: 'workers4', label: l('@tupik/node, 4 workers', '@tupik/node, 4 workers') },
  { key: 'uws', label: l('@tupik/uws, 1 process', '@tupik/uws, 1 processo') },
] as const;

const driverRows = (route: 'get' | 'post'): readonly BarChartRow[] =>
  DRIVER_LABELS.map(({ key, label }) => {
    const result = DRIVERS[key][route];
    return {
      id: key,
      label,
      value: result.reqPerSec,
      range: result,
      text: requests(result),
      detail: l(
        `${thousands(result.min).en} to ${thousands(result.max).en}, p99 ${result.p99} ms`,
        `${thousands(result.min).pt} a ${thousands(result.max).pt}, p99 ${result.p99} ms`,
      ),
      highlight: true,
    };
  });

/** Version, commit, date and machine of the HTTP and router numbers. */
function MeasuredLine() {
  return (
    <p class="benchmarks-tested" data-measured>
      <strong>
        <T en="Tupik tested" pt="Tupik testado" />
      </strong>
      <code>Tupik {MEASURED.version}</code>
      <a href={commitUrl}>
        <code>commit {MEASURED.commit}</code>
      </a>
      <code>{MEASURED.date}</code>
      <code>Node.js {MEASURED.node}</code>
      <code>{MEASURED.cpu}</code>
    </p>
  );
}

export function HttpSection() {
  return (
    <section class="downloads-panel" id="http" aria-labelledby="benchmarks-http-title">
      <header class="section-head">
        <h2 id="benchmarks-http-title">
          <T en="HTTP requests per second" pt="Requisições HTTP por segundo" />
        </h2>
      </header>
      <p class="bench-lead">
        <T
          en="The same app on each Tupik driver for Node.js. No other framework is in this measurement, so it compares the drivers and nothing else."
          pt="O mesmo app em cada driver do Tupik para Node.js. Nenhum outro framework está nesta medição, então ela compara os drivers e mais nada."
        />
      </p>
      <MeasuredLine />
      <ReleaseNote measured={MEASURED.version} />
      <div class="bench-charts">
        <BarChart id="get" title={l('GET /json', 'GET /json')} direction="higher" rows={driverRows('get')} />
        <BarChart id="post" title={l('POST /echo, validated body', 'POST /echo, corpo validado')} direction="higher" rows={driverRows('post')} />
      </div>
      <p class="bench-key">
        <T
          en={`${driversMethod.en}. The marked band below the bar and the smaller numbers go from the slowest to the fastest round; p99 is the median of the rounds. The load generator runs on the same machine and competes for its cores, so compare these numbers with each other and not with those of another machine.`}
          pt={`${driversMethod.pt}. A faixa marcada abaixo da barra e os números menores vão da rodada mais lenta à mais rápida; o p99 é a mediana das rodadas. O gerador de carga roda na mesma máquina e disputa os núcleos, então compare estes números entre si e não com os de outra máquina.`}
        />
      </p>
      <p class="bench-more">
        <a href="/docs/performance/">
          <T en="What the drivers do, and how to use workers" pt="O que os drivers fazem e como usar workers" />
        </a>
      </p>
    </section>
  );
}

/** End of the router scale: the limit of the CI gate, `router.matchP99MaxNs` in benchmarks/budgets.json. */
export const ROUTER_LIMIT_NS = 200;

const span = ({ min, max }: { readonly min: number; readonly max: number }): Localized =>
  l(`${nanoseconds(min).en} to ${nanoseconds(max).en}`, `${nanoseconds(min).pt} a ${nanoseconds(max).pt}`);

const ROUTER_ROWS: readonly BarChartRow[] = [
  {
    id: 'match-into',
    label: l('matchInto(), reused state', 'matchInto(), estado reutilizado'),
    value: ROUTER.matchInto.max,
    range: ROUTER.matchInto,
    text: span(ROUTER.matchInto),
    detail: l(`${ROUTER.runs} runs`, `${ROUTER.runs} execuções`),
    highlight: true,
  },
  {
    id: 'gate',
    label: l('match(), slowest route kind', 'match(), tipo de rota mais lento'),
    value: ROUTER.gateWorst,
    text: nanoseconds(ROUTER.gateWorst),
    detail: l('CI gate, best of 5 samples', 'gate do CI, melhor de 5 amostras'),
    highlight: true,
  },
  {
    id: 'mixed',
    label: l('match(), mixed routes and misses', 'match(), rotas mistas e sem rota'),
    value: ROUTER.mixed.max,
    range: ROUTER.mixed,
    text: span(ROUTER.mixed),
    detail: l(`${ROUTER.runs} runs`, `${ROUTER.runs} execuções`),
    highlight: true,
  },
];

export function RouterSection() {
  return (
    <section class="downloads-panel" id="router" aria-labelledby="benchmarks-router-title">
      <header class="section-head">
        <h2 id="benchmarks-router-title">
          <T en="Router lookup" pt="Busca no roteador" />
        </h2>
      </header>
      <p class="bench-lead">
        <T
          en="The time to find a route, in nanoseconds. It is a small part of a request: the HTTP numbers above include everything else."
          pt="O tempo para achar uma rota, em nanossegundos. É uma parte pequena da requisição: os números HTTP acima incluem todo o resto."
        />
      </p>
      <MeasuredLine />
      <ReleaseNote measured={MEASURED.version} />
      <div class="bench-charts bench-charts--wide">
        <BarChart id="router" title={l('Time per lookup', 'Tempo por busca')} direction="lower" rows={ROUTER_ROWS} max={ROUTER_LIMIT_NS} />
      </div>
      <p class="bench-key">
        <T
          en={`The full width is ${ROUTER_LIMIT_NS} ns, the limit above which CI fails. Where there is a range, the bar goes to the slowest run and the marked band below it covers all of them. The gate keeps the best of 5 samples, so it reads lower than the mixed suite.`}
          pt={`A largura toda são ${ROUTER_LIMIT_NS} ns, o limite acima do qual o CI falha. Onde há faixa, a barra vai até a execução mais lenta e a faixa marcada abaixo dela cobre todas. O gate fica com a melhor de 5 amostras, por isso mostra menos que a suíte mista.`}
        />
      </p>
      <p class="bench-more">
        <a href="/docs/router/">
          <T en="How the router works" pt="Como o roteador funciona" />
        </a>
      </p>
    </section>
  );
}
