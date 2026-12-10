import { l, type Localized } from './i18n';
import type { Benefit, CatalogItem, Step } from './landing';
import { REPO_URL } from './site';

/** Dados da apresentação do @tupik/pages (/pages/); o guia técnico fica em data/content/pages.ts. */

/** Caminho de uma página, na ordem em que createPages roda (packages/pages/src/index.ts). */
export const pageStages: readonly Step[] = [
  {
    id: 'access',
    name: l('Access', 'Acesso'),
    body: l(
      'Every page declares `access`. It runs before the loader, so an anonymous visitor never reaches your data.',
      'Toda página declara `access`. Ele roda antes do loader, então um visitante anônimo nunca chega aos seus dados.',
    ),
  },
  {
    id: 'load',
    name: l('Load', 'Carregar'),
    body: l(
      'The loader reads what the page needs, or returns a `Response` for a 404 or a redirect.',
      'O loader lê o que a página precisa, ou devolve uma `Response` para um 404 ou um redirecionamento.',
    ),
  },
  {
    id: 'cut',
    name: l('Cut', 'Cortar'),
    body: l(
      'The data is cut to the `props` schema: undeclared fields drop out and `secret` fields are removed.',
      'Os dados são cortados ao schema de `props`: campos não declarados saem e campos `secret` são removidos.',
    ),
  },
  {
    id: 'render',
    name: l('Render', 'Renderizar'),
    body: l(
      'Preact renders the HTML on the server. Islands hydrate in the browser, and only on pages that use them.',
      'O Preact renderiza o HTML no servidor. As ilhas hidratam no navegador, e só nas páginas que as usam.',
    ),
  },
];

/** Pontos da seção de ilhas, ao lado do código de uma ilha. */
export const islandPoints: readonly Localized[] = [
  l('Server-rendered first: the content is in the HTML before any script runs.', 'Renderizado no servidor primeiro: o conteúdo está no HTML antes de qualquer script.'),
  l('A page without islands ships no island JavaScript.', 'Página sem ilha não leva JavaScript de ilha.'),
  l('Island props are public JSON, and secrets are already cut before they get there.', 'As props da ilha são JSON público, e os segredos já saíram antes de chegar ali.'),
  l('One `hydrateIslands` call in the client entry, lazy by default.', 'Uma chamada de `hydrateIslands` na entrada do cliente, sob demanda por padrão.'),
  l('Hydrate at once, when idle, when visible or on a media query: `island(name, C, { hydrate })`.', 'Hidrata na hora, no ócio, ao aparecer ou por media query: `island(name, C, { hydrate })`.'),
];

/** Do arquivo em src/pages à rota (packages/pages/src/routes.ts). */
export const routeRows: readonly { file: string; route: Localized }[] = [
  { file: 'pages/index.tsx', route: l('`/`', '`/`') },
  { file: 'pages/users/[id].tsx', route: l('`/users/:id`', '`/users/:id`') },
  { file: 'pages/docs/[...path].tsx', route: l('`/docs/*path`', '`/docs/*path`') },
  { file: 'pages/(marketing)/about.tsx', route: l('`/about`, the group stays out of the URL', '`/about`, o grupo fica fora da URL') },
  { file: 'pages/_layout.tsx', route: l('not a route: wraps the pages of its folder', 'não é rota: envolve as páginas da pasta') },
  { file: 'pages/_404.tsx', route: l('not a route: the page for `notFound()` and unknown URLs', 'não é rota: a página de `notFound()` e de URLs desconhecidas') },
];

/** Onde o build roda; cada um com o guia correspondente. */
export const deployTargets: readonly CatalogItem[] = [
  {
    name: 'Node.js',
    href: '/docs/pages/',
    code: "withStatic(app, { dir: 'dist/client' })",
    text: l('@tupik/node serves the app and withStatic serves the client files.', 'O @tupik/node serve o app e o withStatic serve os arquivos do cliente.'),
  },
  {
    name: 'Cloudflare Workers',
    href: '/docs/pages/',
    code: "tupikPages({ target: 'workers' })",
    text: l('The server bundle is the Worker; Workers Assets serves the client.', 'O bundle do servidor é o Worker; o Workers Assets serve o cliente.'),
  },
];

/** O que vem junto do @tupik/pages além de rotas e ilhas; cada item aponta para a seção do guia. */
export const pageFeatures: readonly Benefit[] = [
  {
    id: 'forms',
    icon: 'send',
    wide: true,
    title: l('Forms', 'Formulários'),
    text: l(
      'Post to the page itself. Cross-site posts get 403, the body is size-limited and validated, and a password is never echoed back.',
      'Envie para a própria página. Envio de outro site recebe 403, o corpo tem limite e validação, e a senha nunca volta.',
    ),
  },
  {
    id: 'layouts',
    icon: 'layout',
    title: l('Layouts and errors', 'Layouts e erros'),
    text: l(
      '`_layout` wraps its folder, `_404` and `_500` render errors, and API clients keep their JSON.',
      '`_layout` envolve a pasta, `_404` e `_500` mostram os erros, e clientes de API continuam com JSON.',
    ),
  },
  {
    id: 'static',
    icon: 'file',
    title: l('Static pages', 'Páginas estáticas'),
    text: l('`prerender` writes public pages to HTML files at build time.', '`prerender` grava páginas públicas em arquivos HTML no build.'),
  },
  {
    id: 'overlay',
    icon: 'eye',
    wide: true,
    title: l('Dev panel', 'Painel do dev'),
    text: l('While you develop, each page shows its access rule and the fields the cut removed.', 'Enquanto você desenvolve, cada página mostra a regra de acesso e os campos que o corte tirou.'),
  },
  {
    id: 'navigation',
    icon: 'navigation',
    title: l('Navigation', 'Navegação'),
    text: l('View transitions and link prefetch in the head, with no JavaScript.', 'Transições de página e prefetch de links no head, sem JavaScript.'),
  },
  {
    id: 'content',
    icon: 'book',
    wide: true,
    title: l('Content and images', 'Conteúdo e imagens'),
    href: '/docs/markdown/',
    text: l(
      'Markdown to safe HTML with no extra package, collections cut to a schema like page props, and an `Image` that cannot shift the layout.',
      'Markdown para HTML seguro sem pacote a mais, coleções cortadas ao schema como as props, e um `Image` que não desloca o layout.',
    ),
  },
];

/** O app de exemplo no repositório público. */
export const EXAMPLE_URL = `${REPO_URL}/tree/main/examples/pages-preact`;
