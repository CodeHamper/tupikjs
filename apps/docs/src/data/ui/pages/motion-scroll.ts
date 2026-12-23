import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Cards longos para rolar dentro do iframe (cada exemplo é uma página própria). `cls` acrescenta classes ao card. */
const rows = (count: number, cls = '') =>
  Array.from({ length: count }, (_, i) => `  <article class="card card-body${cls}">
    <p class="eyebrow">Step ${i + 1}</p>
    <h3 class="card-title">Scroll inside this frame</h3>
    <p class="card-description">Every card reacts to its own position in the view, not to the page around it.</p>
  </article>`).join('\n');

const rowsPt = (count: number, cls = '') =>
  Array.from({ length: count }, (_, i) => `  <article class="card card-body${cls}">
    <p class="eyebrow">Passo ${i + 1}</p>
    <h3 class="card-title">Deslize dentro deste quadro</h3>
    <p class="card-description">Cada card reage à sua posição na tela, não à página ao redor.</p>
  </article>`).join('\n');

const page: UiDocPage = {
  slug: 'motion-scroll',
  group: 'motion',
  order: 3,
  title: l('Scroll effects', 'Efeitos de scroll'),
  description: l(
    'Animations tied to the scroll position: a reading progress bar, reveal and scale while entering, parallax and parallax columns.',
    'Animações presas à posição do scroll: barra de progresso da leitura, revelar e escala ao entrar, parallax e colunas em parallax.',
  ),
  sections: [
    {
      id: 'progress',
      title: l('Reading progress', 'Progresso da leitura'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Add `.motion-progress` as the first child of the page. It is fixed at the top and grows with the scroll. The example below scrolls inside its own frame, so the bar follows that frame.',
            'Adicione `.motion-progress` como primeiro filho da página. Ela fica fixa no topo e cresce com o scroll. O exemplo abaixo rola dentro do próprio quadro, por isso a barra acompanha esse quadro.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 360,
          scroll: true,
          html: l(
            `
<div class="motion-progress" aria-hidden="true"></div>
<main class="container section">
  <p class="eyebrow">Article</p>
  <h2>A long read</h2>
  <p class="lead">Scroll this frame. The bar at the top fills as you move down.</p>
${rows(6)}
</main>`,
            `
<div class="motion-progress" aria-hidden="true"></div>
<main class="container section">
  <p class="eyebrow">Artigo</p>
  <h2>Uma leitura longa</h2>
  <p class="lead">Role este quadro. A barra no topo enche conforme você desce.</p>
${rowsPt(6)}
</main>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            '`--motion-progress-color` sets the color (default is the brand color). Without `animation-timeline` support, the bar stays hidden and the page works as usual.',
            '`--motion-progress-color` define a cor (o padrão é a cor da marca). Sem suporte a `animation-timeline`, a barra fica escondida e a página funciona normalmente.',
          ),
        },
      ],
    },
    {
      id: 'reveal',
      title: l('Reveal while scrolling', 'Revelar ao rolar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `.motion-scroll-reveal` for a fade and rise tied to the scroll. Unlike `data-motion`, the effect follows the scroll both ways: scroll back up and it returns.',
            'Use `.motion-scroll-reveal` para um fade e subida presos ao scroll. Diferente de `data-motion`, o efeito segue o scroll nos dois sentidos: ao rolar de volta para cima, ele some de novo.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 420,
          scroll: true,
          html: l(
            `
<main class="container section">
${rows(5, ' motion-scroll-reveal')}
</main>`,
            `
<main class="container section">
${rowsPt(5, ' motion-scroll-reveal')}
</main>`,
          ),
        },
      ],
    },
    {
      id: 'scale',
      title: l('Scale while scrolling', 'Escala ao rolar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `.motion-scroll-scale` for an image or feature card that grows as it comes into the view. Good for a single hero visual; avoid it on long lists.',
            'Use `.motion-scroll-scale` para uma imagem ou cartão de destaque que cresce ao entrar na tela. Bom para uma única imagem de herói; evite em listas longas.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 420,
          scroll: true,
          html: l(
            `
<main class="container section">
  <div class="card card-body motion-scroll-scale" style="min-height: 180px">
    <p class="card-title">Feature</p>
    <p class="card-description">Grows from 85% as it enters, then settles at full size.</p>
  </div>
  <div style="height: 160px"></div>
  <div class="card card-body motion-scroll-scale" style="min-height: 220px">
    <p class="card-title">Feature two</p>
    <p class="card-description">The same effect, on its own timing.</p>
  </div>
</main>`,
            `
<main class="container section">
  <div class="card card-body motion-scroll-scale" style="min-height: 180px">
    <p class="card-title">Destaque</p>
    <p class="card-description">Cresce de 85% ao entrar e assenta no tamanho cheio.</p>
  </div>
  <div style="height: 160px"></div>
  <div class="card card-body motion-scroll-scale" style="min-height: 220px">
    <p class="card-title">Destaque dois</p>
    <p class="card-description">O mesmo efeito, no seu próprio ritmo.</p>
  </div>
</main>`,
          ),
        },
      ],
    },
    {
      id: 'parallax',
      title: l('Parallax', 'Parallax'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `.motion-parallax` with `--motion-speed` to move an element slower or faster than the scroll. `0.2` is subtle; above `0.5` the effect starts to feel like motion sickness. Keep it on decorative blocks, not on text you need to read.',
            'Use `.motion-parallax` com `--motion-speed` para mover um elemento mais devagar ou mais rápido que o scroll. `0.2` é sutil; acima de `0.5` o efeito começa a causar enjoo. Use em blocos decorativos, não em textos que a pessoa precisa ler.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 420,
          scroll: true,
          html: l(
            `
<main class="container section">
  <div class="motion-parallax" style="--motion-speed: 0.3">
    <div class="card card-body card-highlight">
      <p class="card-title">Slow background block</p>
      <p class="card-description">Moves at 30% of the scroll pace.</p>
    </div>
  </div>
  <div style="height: 200px"></div>
  <div class="motion-parallax" style="--motion-speed: -0.15">
    <div class="card card-body">
      <p class="card-title">Counter-direction</p>
      <p class="card-description">A negative speed moves the other way.</p>
    </div>
  </div>
</main>`,
            `
<main class="container section">
  <div class="motion-parallax" style="--motion-speed: 0.3">
    <div class="card card-body card-highlight">
      <p class="card-title">Bloco de fundo lento</p>
      <p class="card-description">Anda a 30% do ritmo do scroll.</p>
    </div>
  </div>
  <div style="height: 200px"></div>
  <div class="motion-parallax" style="--motion-speed: -0.15">
    <div class="card card-body">
      <p class="card-title">Sentido contrário</p>
      <p class="card-description">Velocidade negativa anda para o outro lado.</p>
    </div>
  </div>
</main>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            `
            > Scroll-driven effects use \`animation-timeline\`, which not every browser supports yet. Where it is missing, the content simply stays in its normal place.
            > Under reduced motion, parallax stops and reveal and scale become a plain fade.
            `,
            `
            > Efeitos presos ao scroll usam \`animation-timeline\`, que nem todo navegador suporta ainda. Onde falta, o conteúdo fica simplesmente no lugar normal.
            > Com movimento reduzido, o parallax para e revelar e escala viram um fade simples.
            `,
          ),
        },
      ],
    },
    {
      id: 'columns',
      title: l('Parallax columns', 'Colunas em parallax'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Add `.motion-columns` to a grid and give it one column per direct child. While the block crosses the view, the odd columns rise and the even columns sink, so a wall of cards feels like it has depth. `--motion-columns-range` sets the travel (default `4rem`) and `--motion-column-speed` multiplies it for one column. The columns move outside their box, so leave room above and below them.',
            'Adicione `.motion-columns` a uma grade e deixe uma coluna por filho direto. Enquanto o bloco atravessa a tela, as colunas ímpares sobem e as pares descem, então um conjunto de cartões parece ter profundidade. `--motion-columns-range` define o percurso (padrão `4rem`) e `--motion-column-speed` multiplica esse percurso numa coluna. As colunas saem da própria caixa, então deixe espaço acima e abaixo delas.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 480,
          scroll: true,
          html: l(
            `
<main class="container section">
  <div class="grid gap-6 md:grid-cols-3 motion-columns">
    <div class="stack">
      <div class="card card-body"><p class="card-title">Import</p><p class="card-description">Bring in your data from a CSV file.</p></div>
      <div class="card card-body"><p class="card-title">Sync</p><p class="card-description">Keep two tools in step.</p></div>
    </div>
    <div class="stack">
      <div class="card card-body"><p class="card-title">Rules</p><p class="card-description">Act when something changes.</p></div>
      <div class="card card-body"><p class="card-title">Alerts</p><p class="card-description">Know before your customers do.</p></div>
    </div>
    <div class="stack">
      <div class="card card-body"><p class="card-title">Reports</p><p class="card-description">Numbers for the weekly meeting.</p></div>
      <div class="card card-body"><p class="card-title">Export</p><p class="card-description">Take your data anywhere.</p></div>
    </div>
  </div>
</main>`,
            `
<main class="container section">
  <div class="grid gap-6 md:grid-cols-3 motion-columns">
    <div class="stack">
      <div class="card card-body"><p class="card-title">Importar</p><p class="card-description">Traga seus dados de um arquivo CSV.</p></div>
      <div class="card card-body"><p class="card-title">Sincronizar</p><p class="card-description">Mantenha duas ferramentas no mesmo passo.</p></div>
    </div>
    <div class="stack">
      <div class="card card-body"><p class="card-title">Regras</p><p class="card-description">Aja quando algo mudar.</p></div>
      <div class="card card-body"><p class="card-title">Alertas</p><p class="card-description">Saiba antes dos seus clientes.</p></div>
    </div>
    <div class="stack">
      <div class="card card-body"><p class="card-title">Relatórios</p><p class="card-description">Números para a reunião semanal.</p></div>
      <div class="card card-body"><p class="card-title">Exportar</p><p class="card-description">Leve seus dados para onde quiser.</p></div>
    </div>
  </div>
</main>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            '> Without scroll-driven support the columns stay still. Under reduced motion they stay still too, and the grid reads the same from top to bottom.',
            '> Sem suporte a efeitos presos ao scroll, as colunas ficam paradas. Com movimento reduzido elas também ficam paradas, e a grade se lê igual de cima para baixo.',
          ),
        },
      ],
    },
  ],
};

export default page;
