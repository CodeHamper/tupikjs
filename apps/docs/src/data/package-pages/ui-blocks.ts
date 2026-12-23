import blocks from '@tupik/ui-blocks/blocks/index.json';
import { l } from '../i18n';
import type { PackageDemoBlock, PackageLanding } from './types';
import { uiCdn } from '../ui/shared';

const count = blocks.length;

/** Blocos da demonstração, lidos do índice do pacote: um id que sumir quebra já na importação, não na página. */
function demoBlocks(ids: readonly string[]): readonly PackageDemoBlock[] {
  return ids.map((id) => {
    const block = blocks.find((item) => item.id === id);
    if (!block) throw new Error(`ui-blocks: demo block "${id}" is not in blocks/index.json`);
    return { id, title: block.title, file: block.file, height: block.height };
  });
}

const categories = new Set(blocks.map((block) => block.category)).size;

const usage = `<!-- load blocks.css after the core stylesheet -->
<link rel="stylesheet" href="${uiCdn('ui.min.css')}">
<link rel="stylesheet" href="${uiCdn('blocks.min.css')}">
<script src="${uiCdn('ui.js')}" defer></script>

<!-- blocks/cta/cta-band.html, pasted into <main> -->
<section class="section">
  <div class="container">
    <div class="cta-band cta-band-brand">
      <h2 class="headline">Close this month in the panel, not in a spreadsheet.</h2>
      <p class="lead">Set up in about 4 minutes.</p>
      <div class="hero-actions justify-center">
        <a class="btn btn-inverse btn-lg" href="#">Start free for 14 days</a>
      </div>
    </div>
  </div>
</section>`;

export const uiBlocks: PackageLanding = {
  slug: 'ui-blocks',
  name: '@tupik/ui-blocks',
  icon: 'layout',
  tagline: l('Ready sections and full pages in plain HTML for Tupik UI.', 'Seções prontas e páginas completas em HTML puro para o Tupik UI.'),
  title: l('Pages you copy, ', 'Páginas que você copia, '),
  accent: l('instead of rebuilding.', 'em vez de refazer.'),
  lead: l(
    `${count} blocks and 8 full templates, from the landing hero to the sign-in code screen, the inbox and the kanban board. Plain HTML: open the file, copy the markup, change the text.`,
    `${count} blocos e 8 templates completos, do herói da landing à tela de código de acesso, a caixa de entrada e o quadro kanban. HTML puro: abra o arquivo, copie a marcação, troque o texto.`,
  ),
  description: l(
    `Blocks for Tupik UI: ${count} sections and 8 full page templates in plain HTML, in English and Portuguese, that follow the light and dark themes.`,
    `Blocos do Tupik UI: ${count} seções e 8 templates de página completos em HTML puro, em inglês e português, que seguem os temas claro e escuro.`,
  ),
  install: 'npm i @tupik/ui-blocks',
  docs: { label: l('Browse the blocks', 'Ver os blocos'), href: '/ui/docs/blocks/' },
  facts: [
    { value: l(String(count), String(count)), label: l('blocks, one HTML file each', 'blocos, um arquivo HTML cada') },
    { value: l(String(categories), String(categories)), label: l('categories, from heroes to empty states', 'categorias, de heróis a estados vazios') },
    { value: l('8', '8'), label: l('full page templates', 'templates de página completa') },
    { value: l('2', '2'), label: l('languages for every template', 'idiomas para cada template') },
  ],
  demo: {
    kind: 'blocks-preview',
    heading: {
      eyebrow: l('Try it', 'Experimente'),
      title: l('Three real blocks, one HTML file each', 'Três blocos reais, um arquivo HTML cada'),
      lead: l(
        'Switch between them. The preview is the block itself in its own frame, and the code beside it is the markup to copy.',
        'Troque entre eles. A prévia é o próprio bloco num quadro isolado, e o código ao lado é a marcação para copiar.',
      ),
    },
    blocks: demoBlocks(['hero-center', 'dashboard-chart', 'cta-band']),
  },
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Start from a finished screen', 'Comece de uma tela pronta'),
      lead: l('No component to install and no build step: the markup is the product.', 'Nenhum componente para instalar e nenhuma etapa de build: a marcação é o produto.'),
    },
    items: [
      {
        id: 'templates',
        icon: 'file-text',
        wide: true,
        title: l('Eight complete pages', 'Oito páginas completas'),
        text: l(
          'Landing, dashboard, login, verify, settings, account, inbox and blog post, in English and in `templates/pt-BR/` with the same file names.',
          'Landing, dashboard, login, verificação, configurações, conta, caixa de entrada e post de blog, em inglês e em `templates/pt-BR/` com os mesmos nomes de arquivo.',
        ),
      },
      {
        id: 'marketing',
        icon: 'megaphone',
        title: l('Marketing sections', 'Seções de marketing'),
        text: l('Heroes, features, bento, logos, stats, pricing, testimonials, FAQ, calls to action, navbars and footers.', 'Heróis, recursos, bento, logos, números, preços, depoimentos, FAQ, chamadas, barras de navegação e rodapés.'),
      },
      {
        id: 'app',
        icon: 'grid',
        title: l('App screens too', 'Telas de app também'),
        text: l('Sign-in and two-factor screens, account menus, dashboard widgets, kanban, chat, notifications and activity feed.', 'Telas de login e dois fatores, menus de conta, widgets de dashboard, kanban, chat, notificações e feed de atividade.'),
      },
      {
        id: 'theme',
        icon: 'moon',
        title: l('Light and dark with no changes', 'Claro e escuro sem mudar nada'),
        text: l('Colors come only from design tokens, so every block follows the theme of the page around it.', 'As cores vêm só dos tokens de design, então cada bloco segue o tema da página em volta.'),
      },
      {
        id: 'interactions',
        icon: 'clock',
        title: l('Interactions with a note', 'Interações com instrução'),
        text: l('Hold to confirm, undo toast and file upload say in a comment at the top what your app must wire.', 'Confirmação por pressão longa, aviso de desfazer e envio de arquivo trazem num comentário, no topo, o que o seu app precisa ligar.'),
      },
      {
        id: 'index',
        icon: 'database',
        title: l('A typed list of blocks', 'Uma lista tipada de blocos'),
        text: l('`blocks/index.json` gives id, category, title and description in both languages, plus a preview height.', '`blocks/index.json` traz id, categoria, título e descrição nos dois idiomas, mais a altura da prévia.'),
      },
      {
        id: 'validated',
        icon: 'shield-check',
        wide: true,
        title: l('Validated on every build', 'Validado a cada build'),
        text: l(
          'The build fails on an unknown class, a repeated `id`, a `<label for>` with no field, a hardcoded color, a dash in visible text or a template missing its other language.',
          'O build falha com classe desconhecida, `id` repetido, `<label for>` sem campo, cor fixa, travessão no texto visível ou template sem a versão no outro idioma.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Copy a block into your page', 'Copie um bloco para a sua página'),
      lead: l('Load the two stylesheets, paste the section, replace the text.', 'Carregue as duas folhas de estilo, cole a seção, troque o texto.'),
    },
    points: [
      l('Blocks use only classes from `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts` and `blocks.css`.', 'Os blocos usam só classes do `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts` e do `blocks.css`.'),
      l('Menus, tabs, code fields and password toggles come from `ui.js`; blocks ship no script of their own.', 'Menus, abas, campos de código e o botão de mostrar senha vêm do `ui.js`; os blocos não trazem script próprio.'),
      l('Block text is in English: replace it before you publish.', 'O texto dos blocos está em inglês: troque antes de publicar.'),
    ],
    code: usage,
    label: 'index.html',
  },
  cta: {
    title: l('Skip the blank page', 'Pule a página em branco'),
    lead: l('Install it, open a template in the browser and make it yours.', 'Instale, abra um template no navegador e deixe com a sua cara.'),
  },
};
