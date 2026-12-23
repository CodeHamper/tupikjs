import { definePage } from '@tupik/pages';
import { BENCHMARK } from '@site-data/benchmark-results';
import { l, type Localized } from '@site-data/i18n';
import { REPO_URL } from '@site-data/site';
import { BuildSection, HeadlineRatios, HttpSection, ReadingSection, RouterSection, VerdictSection } from '../components/benchmarks/sections.js';
import { CodeBlock } from '../components/shell/CodeBlock.js';
import { T } from '../components/shell/T.js';
import { BENCHMARK_MOTION_SCRIPT } from '../lib/benchmark-motion.js';
import { pageHead } from '../lib/head.js';

const README_URL = `${REPO_URL}/tree/main/benchmarks/pages-bench/`;

/** The sections of the page, in order: the links under the introduction. */
const SECTIONS: readonly { readonly id: string; readonly label: Localized }[] = [
  { id: 'build', label: l('Site build', 'Build do site') },
  { id: 'http', label: l('HTTP', 'HTTP') },
  { id: 'router', label: l('Router', 'Roteador') },
  { id: 'method', label: l('Methodology', 'Metodologia') },
  { id: 'reproduce', label: l('Run it yourself', 'Rode você mesmo') },
];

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
    'The Tupik packages are built from the repository, not installed from npm. The run records their versions and the commit, shown under the charts.',
    'Os pacotes do Tupik são construídos a partir do repositório, não instalados do npm. A execução registra as versões e o commit, mostrados abaixo dos gráficos.',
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
    `Sizes are the uncompressed bytes of the folder a static host would serve. On every build, each of the ${BENCHMARK.pages} routes is checked for its title and every paragraph.`,
    `Os tamanhos são os bytes sem compressão da pasta que um host estático serviria. A cada build, cada uma das ${BENCHMARK.pages} rotas é conferida pelo título e por todos os parágrafos.`,
  ),
];

const NOT_MEASURED: readonly Localized[] = [
  l('Images, islands and client components.', 'Imagens, islands e componentes de cliente.'),
  l('Data fetching, and incremental rebuilds in development.', 'Busca de dados e rebuilds incrementais em desenvolvimento.'),
  l('Sites of another size: one small site says little about one with thousands of pages.', 'Sites de outro tamanho: um site pequeno diz pouco sobre um com milhares de páginas.'),
  l('Tupik against other HTTP frameworks: the HTTP numbers compare only the drivers of Tupik.', 'O Tupik contra outros frameworks HTTP: os números HTTP comparam só os drivers do Tupik.'),
];

const ENVIRONMENT: readonly { readonly term: Localized; readonly value: Localized }[] = [
  { term: l('Date', 'Data'), value: l(BENCHMARK.date, BENCHMARK.date) },
  { term: l('Runtime', 'Runtime'), value: l(`Node.js ${BENCHMARK.node}`, `Node.js ${BENCHMARK.node}`) },
  { term: l('Platform', 'Plataforma'), value: l(BENCHMARK.platform, BENCHMARK.platform) },
  { term: l('Processor', 'Processador'), value: l(BENCHMARK.cpu, BENCHMARK.cpu) },
  { term: l('Disk', 'Disco'), value: l(BENCHMARK.disk, BENCHMARK.disk) },
  { term: l('Other load on the machine', 'Outra carga na máquina'), value: BENCHMARK.load },
];

const REPRODUCE = `git clone ${REPO_URL}.git
cd tupikjs
pnpm install
pnpm build
pnpm bench:pages`;

const COMMANDS: readonly { readonly command: string; readonly text: Localized }[] = [
  { command: 'pnpm bench:pages', text: l('Site build: the three tools, two builds each.', 'Build do site: as três ferramentas, dois builds cada.') },
  { command: 'pnpm bench:drivers', text: l('HTTP requests per second of each driver.', 'Requisições HTTP por segundo de cada driver.') },
  { command: 'pnpm bench:ci', text: l('Slowest route kind, with the limit used in CI.', 'Tipo de rota mais lento, com o limite usado no CI.') },
  { command: 'pnpm bench', text: l('matchInto(), the mixed suite, and Node.js next to bare node:http.', 'matchInto(), a suíte mista e o Node.js ao lado do node:http puro.') },
];

const TITLE = l('Tupik benchmarks: builds, HTTP and router, measured', 'Benchmarks do Tupik: builds, HTTP e roteador, medidos');

function Benchmarks() {
  return (
    <section class="metrics-page benchmarks-page" aria-labelledby="benchmarks-title" data-bench>
      <header class="bench-hero">
        <div class="bench-hero__copy">
          <p class="metrics-page__eyebrow">$ pnpm bench</p>
          <h1 id="benchmarks-title">
            <T en="Benchmarks you can run again" pt="Benchmarks que você pode repetir" />
          </h1>
          <p class="metrics-page__intro">
            <T
              en="How long Tupik Pages takes to build a site next to Astro and Next.js, how many requests each driver answers, and what a route lookup costs. Every number comes with the version, the commit and the command that produced it."
              pt="Quanto tempo o Tupik Pages leva para gerar um site ao lado de Astro e Next.js, quantas requisições cada driver responde e quanto custa achar uma rota. Todo número vem com a versão, o commit e o comando que o produziu."
            />
          </p>
        </div>
        <HeadlineRatios />
      </header>
      <VerdictSection />

      <nav class="bench-jump" aria-label="Sections of this page" data-aria-en="Sections of this page" data-aria-pt="Seções desta página">
        <ul data-bench-nav>
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>
                <T en={section.label.en} pt={section.label.pt} />
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <ReadingSection />
      <BuildSection />
      <HttpSection />
      <RouterSection />

      <section class="downloads-panel" id="method" aria-labelledby="benchmarks-method-title">
        <header class="section-head">
          <h2 id="benchmarks-method-title">
            <T en="Methodology" pt="Metodologia" />
          </h2>
        </header>
        <p class="bench-lead">
          <T
            en="How the site build was measured. The HTTP and router sections state their own conditions."
            pt="Como o build do site foi medido. As seções de HTTP e do roteador trazem as próprias condições."
          />
        </p>
        <dl class="bench-environment">
          {ENVIRONMENT.map((entry) => (
            <div key={entry.term.en}>
              <dt>
                <T en={entry.term.en} pt={entry.term.pt} />
              </dt>
              <dd>
                <T en={entry.value.en} pt={entry.value.pt} />
              </dd>
            </div>
          ))}
        </dl>
        <ul class="benchmarks-list benchmarks-list--columns">
          {METHOD.map((item) => (
            <li key={item.en}>
              <T en={item.en} pt={item.pt} />
            </li>
          ))}
        </ul>
        <h3 class="bench-subtitle">
          <T en="What this does not measure" pt="O que isto não mede" />
        </h3>
        <ul class="benchmarks-list benchmarks-list--columns" data-not-measured>
          {NOT_MEASURED.map((item) => (
            <li key={item.en}>
              <T en={item.en} pt={item.pt} />
            </li>
          ))}
        </ul>
      </section>

      <section class="downloads-panel" id="reproduce" aria-labelledby="benchmarks-reproduce-title">
        <header class="section-head">
          <h2 id="benchmarks-reproduce-title">
            <T en="Run it yourself" pt="Rode você mesmo" />
          </h2>
        </header>
        <div class="bench-reproduce">
          <CodeBlock code={REPRODUCE} label="terminal" />
          <dl class="bench-commands">
            {COMMANDS.map((entry) => (
              <div key={entry.command}>
                <dt>
                  <code>{entry.command}</code>
                </dt>
                <dd>
                  <T en={entry.text.en} pt={entry.text.pt} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <p class="benchmarks-page__readme">
          <T
            en="The fixtures, the runner, the full method and every difference between the tools are in the repository:"
            pt="As fixtures, o runner, o método completo e cada diferença entre as ferramentas estão no repositório:"
          />{' '}
          <a href={README_URL}>
            <code>benchmarks/pages-bench/</code>
          </a>
          . <T en="Use a fast disk: from a mechanical one, most of the time goes to reading node_modules." pt="Use um disco rápido: em um mecânico, a maior parte do tempo vai para ler o node_modules." />
        </p>
      </section>
      <script dangerouslySetInnerHTML={{ __html: BENCHMARK_MOTION_SCRIPT }} />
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
      'Build times of one 52-page site on Tupik Pages, Astro and Next.js, plus HTTP and router numbers, with version, commit and method.',
      'Tempo de build de um site de 52 páginas no Tupik Pages, Astro e Next.js, e números de HTTP e roteador, com versão, commit e método.',
    ),
    path: '/benchmarks/',
  }),
  component: Benchmarks,
});
