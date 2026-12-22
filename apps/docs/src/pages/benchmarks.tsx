import { definePage } from '@tupik/pages';
import { BENCHMARK, BENCHMARK_RESULTS } from '@site-data/benchmark-results';
import { l, type Localized } from '@site-data/i18n';
import { REPO_URL } from '@site-data/site';
import { T } from '../components/shell/T.js';
import { pageHead } from '../lib/head.js';
import { bilingual } from '../lib/numbers.js';

const README_URL = `${REPO_URL}/tree/main/benchmarks/pages-bench/`;

const BYTE_COLUMNS = [
  { key: 'html', label: l('HTML', 'HTML') },
  { key: 'css', label: l('CSS', 'CSS') },
  { key: 'js', label: l('JS', 'JS') },
  { key: 'other', label: l('Other', 'Outros') },
  { key: 'total', label: l('Total', 'Total') },
] as const;

const BUILD_LABELS: readonly Localized[] = [l('Build 1 (cold)', 'Build 1 (frio)'), l('Build 2 (cached)', 'Build 2 (com cache)')];

const METHOD: readonly Localized[] = [
  l(
    `The site is a deterministic corpus: ${BENCHMARK.posts} posts and 2 pages in Markdown, written by a generator with no randomness and no clock.`,
    `O site é um corpus determinístico: ${BENCHMARK.posts} posts e 2 páginas em Markdown, escritos por um gerador sem aleatoriedade e sem relógio.`,
  ),
  l(
    'The three fixtures hold the same files, byte for byte, and the same stylesheet. The run stops if a file differs from what the generator writes.',
    'As três fixtures têm os mesmos arquivos, byte a byte, e a mesma folha de estilo. A execução para se algum arquivo diferir do que o gerador escreve.',
  ),
  l(
    "Installing dependencies is outside the measurement. The time is the wall clock of each tool's own build command, from start to exit.",
    'A instalação das dependências fica fora da medição. O tempo é o relógio de parede do comando de build de cada ferramenta, do início ao fim.',
  ),
  l(
    'The Tupik packages are built from the repository, not installed from npm. The run records their versions and the commit, shown above the table.',
    'Os pacotes do Tupik são construídos a partir do repositório, não instalados do npm. A execução registra as versões e o commit, mostrados acima da tabela.',
  ),
  l(
    'Each tool builds twice. Build 1 is cold, with the output folder and the caches removed. Build 2 removes only the output folder.',
    'Cada ferramenta faz dois builds. O build 1 é frio, com a pasta de saída e os caches removidos. O build 2 remove só a pasta de saída.',
  ),
  l(
    'Times change with the load of the machine, so read them as an order of magnitude. Sizes are deterministic: the same input gives the same bytes.',
    'Os tempos variam com a carga da máquina, então leia como ordem de grandeza. Os tamanhos são determinísticos: a mesma entrada gera os mesmos bytes.',
  ),
  l(
    'Sizes are the uncompressed bytes of the folder a static host would serve. On every build, each of the 52 routes is checked for its title and every paragraph.',
    'Os tamanhos são os bytes sem compressão da pasta que um host estático serviria. A cada build, cada uma das 52 rotas é conferida pelo título e por todos os parágrafos.',
  ),
];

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

const TITLE = l(
  'Tupik benchmarks: build time and output size, measured',
  'Benchmarks do Tupik: tempo de build e tamanho da saída, medidos',
);

function Benchmarks() {
  return (
    <section class="metrics-page benchmarks-page" aria-labelledby="benchmarks-title">
      <p class="metrics-page__eyebrow">$ node benchmarks/pages-bench/run.mjs</p>
      <h1 id="benchmarks-title">
        <T en="Benchmarks" pt="Benchmarks" />
      </h1>
      <p class="metrics-page__intro">
        <T
          en={`The same site, three build tools. ${BENCHMARK.pages} static pages built by Tupik Pages, Astro and Next.js on the same machine, from the same files. How long each build takes and how many bytes it writes.`}
          pt={`O mesmo site, três ferramentas de build. ${BENCHMARK.pages} páginas estáticas geradas por Tupik Pages, Astro e Next.js na mesma máquina, a partir dos mesmos arquivos. Quanto tempo cada build leva e quantos bytes escreve.`}
        />
      </p>

      <section class="downloads-panel" aria-labelledby="benchmarks-results-title">
        <header class="section-head">
          <h2 id="benchmarks-results-title">
            <T en="Results" pt="Resultados" />
          </h2>
        </header>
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
        <p class="downloads-panel__meta">
          <T en="Measured on" pt="Medido em" /> <code>{BENCHMARK.date}</code> · Node.js <code>{BENCHMARK.node}</code> ·{' '}
          <code>{BENCHMARK.platform}</code> ·{' '}
          <T
            en="Times in milliseconds, sizes in bytes without compression."
            pt="Tempos em milissegundos, tamanhos em bytes sem compressão."
          />
        </p>
        <div class="downloads-table-wrap" role="region" aria-labelledby="benchmarks-results-title" tabIndex={0}>
          <table class="downloads-table benchmarks-table" aria-labelledby="benchmarks-results-title">
            <thead>
              <tr>
                <th scope="col">
                  <T en="Tool" pt="Ferramenta" />
                </th>
                {BUILD_LABELS.map((label) => (
                  <th scope="col" class="downloads-table__num" key={label.en}>
                    <T en={label.en} pt={label.pt} />
                  </th>
                ))}
                <th scope="col" class="downloads-table__num">
                  <T en="Pages" pt="Páginas" />
                </th>
                {BYTE_COLUMNS.map((column) => (
                  <th scope="col" class="downloads-table__num" key={column.key}>
                    <T en={column.label.en} pt={column.label.pt} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BENCHMARK_RESULTS.map((result) => (
                <tr data-tool={result.id} key={result.id}>
                  <th scope="row">
                    <span class="benchmarks-table__tool">{result.label}</span>
                    <span class="benchmarks-table__versions">
                      {result.versions.map((item) => (
                        <code key={item.name}>
                          {item.name} {item.version}
                        </code>
                      ))}
                    </span>
                  </th>
                  {result.buildMs.map((ms, run) => (
                    <td class="downloads-table__num" key={run}>
                      <T {...bilingual(ms)} />
                    </td>
                  ))}
                  <td class="downloads-table__num">
                    <T {...bilingual(result.pages)} />
                  </td>
                  {BYTE_COLUMNS.map((column) => (
                    <td class={`downloads-table__num${column.key === 'total' ? ' benchmarks-table__total' : ''}`} key={column.key}>
                      <T {...bilingual(result.bytes[column.key])} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul class="benchmarks-list benchmarks-list--notes">
          {NOTES.map((note) => (
            <li key={note.en}>
              <T en={note.en} pt={note.pt} code />
            </li>
          ))}
        </ul>
      </section>

      <section class="downloads-panel" aria-labelledby="benchmarks-method-title">
        <header class="section-head">
          <h2 id="benchmarks-method-title">
            <T en="Methodology" pt="Metodologia" />
          </h2>
        </header>
        <ul class="benchmarks-list">
          {METHOD.map((item) => (
            <li key={item.en}>
              <T en={item.en} pt={item.pt} />
            </li>
          ))}
        </ul>
        <p class="benchmarks-page__readme">
          <T
            en="The fixtures, the runner, the full method and every difference between the tools are in the repository:"
            pt="As fixtures, o runner, o método completo e cada diferença entre as ferramentas estão no repositório:"
          />{' '}
          <a href={README_URL}>
            <code>benchmarks/pages-bench/</code>
          </a>
          . <T en="Run it on your machine and compare." pt="Rode na sua máquina e compare." />
        </p>
      </section>
    </section>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: TITLE.en,
  head: pageHead({
    title: TITLE,
    description: l(
      'The same 52-page site built by Tupik Pages, Astro and Next.js: build times and output bytes, with the method and the fixtures in the repository.',
      'O mesmo site de 52 páginas gerado por Tupik Pages, Astro e Next.js: tempos de build e bytes de saída, com o método e as fixtures no repositório.',
    ),
    path: '/benchmarks/',
  }),
  component: Benchmarks,
});
