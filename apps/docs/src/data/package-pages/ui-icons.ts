import icons from '@tupik/ui-icons/json';
import { l } from '../i18n';
import type { PackageLanding } from './types';

const count = icons.length;
const categories = new Set(icons.map((icon) => icon.category)).size;

const usage = `<!-- one sprite for the whole site, cached once -->
<svg class="icon" aria-hidden="true">
  <use href="/icons.svg#i-git-branch" />
</svg>

<!-- size and weight are plain CSS -->
<button class="btn">
  <svg class="icon icon-sm" aria-hidden="true"><use href="/icons.svg#i-rocket" /></svg>
  Deploy
</button>

<style>
  .icon { width: 1.25em; height: 1.25em; stroke-width: 1.75; }
  .danger .icon { color: var(--tk-danger); }
</style>

// build tools and search read the typed index
import icons from '@tupik/ui-icons/json';
icons.filter((icon) => icon.tags.includes('deploy'));`;

export const uiIcons: PackageLanding = {
  slug: 'ui-icons',
  name: '@tupik/ui-icons',
  icon: 'star',
  tagline: l('Stroke icons as one SVG sprite: no font, no JavaScript.', 'Ícones de traço num único sprite SVG, sem fonte e sem JavaScript.'),
  title: l('Icons that weigh ', 'Ícones que pesam '),
  accent: l('one request.', 'uma requisição.'),
  lead: l(
    `${count} stroke icons drawn on one 24 grid, shipped as a single SVG sprite. They take color and weight from CSS, follow both themes and run with zero JavaScript.`,
    `${count} ícones de traço desenhados na mesma grade 24, entregues num único sprite SVG. Recebem a cor e a espessura do CSS, seguem os dois temas e rodam sem nenhum JavaScript.`,
  ),
  description: l(
    `${count} stroke icons for Tupik UI in one SVG sprite: currentColor, CSS stroke width, standalone SVG files and a typed JSON index.`,
    `${count} ícones de traço do Tupik UI num sprite SVG: currentColor, espessura no CSS, SVGs avulsos e índice JSON tipado.`,
  ),
  install: 'npm i @tupik/ui-icons',
  docs: { label: l('Read the icon docs', 'Ler a documentação'), href: '/ui/docs/icons/' },
  facts: [
    { value: l(String(count), String(count)), label: l('icons on one grid', 'ícones na mesma grade') },
    { value: l(String(categories), String(categories)), label: l('categories, from arrows to dev tools', 'categorias, de setas a ferramentas de desenvolvimento') },
    { value: l('0 KB', '0 KB'), label: l('of JavaScript at runtime', 'de JavaScript no navegador') },
    { value: l('1', '1'), label: l('request for every icon on the site', 'requisição para todos os ícones do site') },
  ],
  demo: {
    kind: 'icon-explorer',
    heading: {
      eyebrow: l('Try it', 'Experimente'),
      title: l('Search, resize, change the weight', 'Busque, mude o tamanho e a espessura'),
      lead: l(
        'Every tile below is the real sprite. The sliders only change CSS, the same two properties your stylesheet would set.',
        'Cada ícone abaixo é do sprite de verdade. Os controles só mudam CSS, as mesmas duas propriedades que a sua folha de estilos definiria.',
      ),
    },
  },
  benefits: {
    heading: {
      eyebrow: l('Why this set', 'Por que este conjunto'),
      title: l('Icons that behave like text', 'Ícones que se comportam como texto'),
      lead: l('No component to import, no font to load, no build step to tree-shake.', 'Nenhum componente para importar, nenhuma fonte para carregar, nenhuma etapa de build para cortar o que sobra.'),
    },
    items: [
      {
        id: 'sprite',
        icon: 'layers',
        wide: true,
        title: l('One sprite, cached once', 'Um sprite, em cache'),
        text: l(
          'Every icon is a `<symbol>` in `sprite.svg`. Pages reference it with `<use>`, so the browser downloads the set once and every page after that pays nothing.',
          'Cada ícone é um `<symbol>` no `sprite.svg`. As páginas apontam para ele com `<use>`, então o navegador baixa o conjunto uma vez e as páginas seguintes reaproveitam o arquivo sem custo.',
        ),
      },
      {
        id: 'color',
        icon: 'sun',
        title: l('Color and theme from CSS', 'Cor e tema pelo CSS'),
        text: l('Icons draw with `currentColor`: they follow the text, hover states and dark mode without a second file.', 'Os ícones desenham com `currentColor`: seguem o texto, o hover e o tema escuro sem um segundo arquivo.'),
      },
      {
        id: 'weight',
        icon: 'sliders',
        title: l('Weight is one property', 'Espessura é uma propriedade'),
        text: l('The markup carries no stroke. `stroke-width` on `.icon` makes the whole set lighter or bolder at once.', 'A marcação não traz traço. O `stroke-width` em `.icon` deixa o conjunto inteiro mais leve ou mais forte de uma vez.'),
      },
      {
        id: 'zero-js',
        icon: 'zap',
        title: l('Zero JavaScript', 'Zero JavaScript'),
        text: l('Plain SVG shapes: they render in server HTML, emails, static sites and islands alike.', 'Formas SVG simples: aparecem no HTML do servidor, em e-mails, sites estáticos e ilhas do mesmo jeito.'),
      },
      {
        id: 'standalone',
        icon: 'file',
        title: l('A file per icon when you need it', 'Um arquivo por ícone quando precisar'),
        text: l('`dist/svg/<name>.svg` carries its own stroke attributes for images, emails or design tools.', '`dist/svg/<nome>.svg` traz os próprios atributos de traço para imagens, e-mails ou ferramentas de design.'),
      },
      {
        id: 'index',
        icon: 'database',
        title: l('A typed index', 'Um índice tipado'),
        text: l('`@tupik/ui-icons/json` lists name, category, tags and shapes, ready for a picker, a search or a build script.', '`@tupik/ui-icons/json` lista nome, categoria, tags e formas, pronto para um seletor, uma busca ou um script de build.'),
      },
      {
        id: 'checked',
        icon: 'shield-check',
        wide: true,
        title: l('Checked on every build', 'Conferido a cada build'),
        text: l(
          'The build refuses fixed colors, inline strokes, unknown elements and names out of kebab-case, so a new icon cannot break the set.',
          'O build recusa cor fixa, traço na marcação, elemento desconhecido e nome fora do kebab-case, então um ícone novo não quebra o conjunto.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Markup you can read', 'Marcação que dá para ler'),
      lead: l('The same three lines work in HTML, Preact, React or Astro.', 'As mesmas três linhas funcionam em HTML, Preact, React ou Astro.'),
    },
    points: [
      l('`aria-hidden` icons next to text, `aria-label` on icon-only buttons.', 'Use `aria-hidden` em ícones ao lado de texto, e `aria-label` em botões só com ícone.'),
      l('`icon-sm`, `icon-lg` and `icon-xl` from `@tupik/ui`, or any size in `em`.', '`icon-sm`, `icon-lg` e `icon-xl` do `@tupik/ui`, ou qualquer tamanho em `em`.'),
      l('Serve the sprite from your own domain: no third-party request.', 'Sirva o sprite do seu domínio: nenhuma requisição a terceiros.'),
    ],
    code: usage,
    label: 'index.html',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('How the usual options compare', 'Como as opções comuns se comparam'),
    },
    columns: ['@tupik/ui-icons', 'Icon font', 'Icon components', 'Copied SVG files'],
    rows: [
      { feature: l('No JavaScript at runtime', 'Sem JavaScript no navegador'), cells: [true, true, false, true] },
      { feature: l('All icons in one cached request', 'Todos os ícones numa requisição em cache'), cells: [true, true, false, false] },
      { feature: l('Crisp shapes, no font hinting', 'Formas nítidas, sem hinting de fonte'), cells: [true, false, true, true] },
      { feature: l('Stroke width from CSS', 'Espessura pelo CSS'), cells: [true, false, l('prop', 'prop'), false] },
      { feature: l('Works without a framework', 'Funciona sem framework'), cells: [true, true, false, true] },
      { feature: l('Searchable typed index', 'Índice tipado pesquisável'), cells: [true, false, l('some', 'alguns'), false] },
    ],
  },
  cta: {
    title: l('Add the sprite, keep the bundle', 'Coloque o sprite, mantenha o bundle'),
    lead: l('Install it, copy one icon from the gallery and ship.', 'Instale, copie um ícone da galeria e publique.'),
  },
};
