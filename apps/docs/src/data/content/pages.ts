import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import * as snippet from './pages-snippets';
import { isUnreleased } from '../packages';

/** Página do @tupik/pages (Preact SSR + ilhas sobre rotas Tupik), espelho de packages/pages/README.md. */

const pages: ContentGuide = {
  slug: 'pages',
  lead: l(
    'Server-rendered pages with Preact and islands, where every page is a Tupik route: access is required and the loader data is cut to the declared props before it reaches the HTML.',
    'Páginas renderizadas no servidor com Preact e ilhas, em que cada página é uma rota Tupik: o acesso é obrigatório e os dados do loader são cortados às props declaradas antes de chegar ao HTML.',
  ),
  sections: [
    section(
      l('What it does', 'O que faz'),
      ...(isUnreleased('@tupik/pages')
        ? [
            note(
              'Preview: <code>@tupik/pages</code> is not on npm yet. The API below is the one in the repository and may still change before the first release.',
              'Prévia: o <code>@tupik/pages</code> ainda não está no npm. A API abaixo é a do repositório e ainda pode mudar antes da primeira versão.',
            ),
          ]
        : []),
      list(
        l('File routes from <code>src/pages</code>, with params and wildcards.', 'Rotas por arquivo a partir de <code>src/pages</code>, com parâmetros e curingas.'),
        l(
          'Each page declares <code>access</code>, which runs before the loader like on any Tupik route.',
          'Cada página declara <code>access</code>, que roda antes do loader como em qualquer rota Tupik.',
        ),
        l(
          'The loader output is cut to the <code>props</code> schema: undeclared fields are dropped and <code>secret</code> fields never reach the HTML.',
          'A saída do loader é cortada ao schema de <code>props</code>: campos não declarados saem e campos <code>secret</code> nunca chegam ao HTML.',
        ),
        l(
          'Islands hydrate only where they render: a page without islands ships no island JavaScript.',
          'As ilhas hidratam só onde aparecem: página sem ilha não leva JavaScript de ilha.',
        ),
        l(
          'Forms post to the page itself: same-origin check, size limit and validation before your code, and the password never echoed back.',
          'Formulários enviam para a própria página: checagem de origem, limite de tamanho e validação antes do seu código, e a senha nunca volta.',
        ),
        l('Folder layouts, <code>_404</code> and <code>_500</code> pages, and static files for public pages.', 'Layouts por pasta, páginas <code>_404</code> e <code>_500</code>, e arquivos estáticos para páginas públicas.'),
        l('A Vite plugin for dev and build, deployed on Node.js or Cloudflare Workers.', 'Um plugin do Vite para dev e build, com deploy em Node.js ou Cloudflare Workers.'),
      ),
    ),
    section(
      l('Quick start', 'Começo rápido'),
      code('npm install @tupik/pages @tupik/core preact\nnpm install -D vite', 'terminal'),
      code(snippet.app, 'src/app.ts'),
      code(snippet.userPage, 'src/pages/users/[id].tsx'),
      code(snippet.vite, 'vite.config.ts'),
      code(snippet.server, 'src/server.ts'),
      p(
        'A loader may return a <code>Response</code> (or <code>ctx.redirect(...)</code>) to replace the page, or call <code>notFound()</code> to render <code>_404</code>. With <code>dev: true</code>, a returned secret throws instead of being cut silently.',
        'O loader pode devolver uma <code>Response</code> (ou <code>ctx.redirect(...)</code>) no lugar da página, ou chamar <code>notFound()</code> para renderizar o <code>_404</code>. Com <code>dev: true</code>, um segredo devolvido gera erro em vez de ser cortado em silêncio.',
      ),
    ),
    section(
      l('File routes', 'Rotas por arquivo'),
      table(
        l('From file to route', 'Do arquivo à rota'),
        [l('File', 'Arquivo'), l('Route', 'Rota')],
        [
          ['<code>pages/index.tsx</code>', '<code>/</code>'],
          ['<code>pages/about.tsx</code>', '<code>/about</code>'],
          ['<code>pages/users/[id].tsx</code>', '<code>/users/:id</code>'],
          ['<code>pages/docs/[...path].tsx</code>', '<code>/docs/*path</code>'],
          ['<code>pages/(marketing)/about.tsx</code>', l('<code>/about</code> (the group is not in the URL)', '<code>/about</code> (o grupo não entra na URL)')],
          ['<code>pages/_layout.tsx</code>', l('layout of the folder, not a route', 'layout da pasta, não é rota')],
          ['<code>pages/_404.tsx</code>, <code>pages/_500.tsx</code>', l('error pages, not routes', 'páginas de erro, não são rotas')],
        ],
      ),
      p(
        'Static routes come before params, and params before wildcards. Two files for the same route are refused at startup.',
        'Rotas fixas vêm antes de parâmetros, e parâmetros antes de curingas. Dois arquivos para a mesma rota são recusados na subida.',
      ),
    ),
    section(
      l('Page head and the html element', 'Head da página e o elemento html'),
      p(
        'A page can set its own head and <code>&lt;html&gt;</code> attributes, as an object or as a function of the cut props:',
        'Uma página pode definir o próprio head e os atributos do <code>&lt;html&gt;</code>, como objeto ou como função das props cortadas:',
      ),
      code(
        `head: {
  description: 'Tupik Pages',
  canonical: 'https://tupik.org/pages',
  alternates: [{ hreflang: 'pt-BR', href: 'https://tupik.org/pt/pages' }],
  meta: [{ property: 'og:type', content: 'website' }],
  styles: ['/pages.css'],
  htmlAttrs: { lang: 'pt-BR', 'data-theme': 'dark' },
},`,
        'src/pages/index.tsx',
      ),
      list(
        l(
          '<code>description</code>, <code>canonical</code>, <code>alternates</code> and <code>meta</code> become tags in the head; <code>meta</code> accepts <code>name</code> or <code>property</code>.',
          '<code>description</code>, <code>canonical</code>, <code>alternates</code> e <code>meta</code> viram tags no head; <code>meta</code> aceita <code>name</code> ou <code>property</code>.',
        ),
        l('Page <code>styles</code> load after the global CSS.', 'Os <code>styles</code> da página carregam depois do CSS global.'),
        l(
          '<code>htmlAttrs</code> go on <code>&lt;html&gt;</code>; a <code>lang</code> there wins over <code>createPages</code>.',
          '<code>htmlAttrs</code> vão no <code>&lt;html&gt;</code>; um <code>lang</code> ali vence o do <code>createPages</code>.',
        ),
        l(
          'Every value is escaped. Attribute names use lowercase letters, digits and dashes; <code>definePage</code> refuses others.',
          'Todo valor é escapado. Nomes de atributo usam letras minúsculas, dígitos e hífens; <code>definePage</code> recusa os demais.',
        ),
        l(
          '<code>links</code> adds <code>&lt;link&gt;</code> tags (favicon, font preload, manifest); <code>rel</code> matches <code>/^[a-z][a-z0-9 -]*$/</code>.',
          '<code>links</code> adiciona tags <code>&lt;link&gt;</code> (favicon, preload de fonte, manifest); <code>rel</code> segue <code>/^[a-z][a-z0-9 -]*$/</code>.',
        ),
        l(
          '<code>scripts</code> in a page head links files only, as <code>{ src, type?: \'module\' }</code> where <code>src</code> is a path on the site starting with <code>/</code>. Inline code belongs to the global <code>createPages({ head })</code>, where an <code>inline</code> script writes <code>&lt;/</code> as <code>&lt;\\/</code>; a page or layout head that declares it is rejected.',
          '<code>scripts</code> em um head de página liga só arquivos, como <code>{ src, type?: \'module\' }</code>, com <code>src</code> sendo um caminho do site que começa com <code>/</code>. Código inline fica no <code>createPages({ head })</code> global, onde um script <code>inline</code> escreve <code>&lt;/</code> como <code>&lt;\\/</code>; um head de página ou layout que o declare é recusado.',
        ),
      ),
    ),
    section(
      l('Global head and html attributes', 'Head e atributos html globais'),
      p(
        'A global <code>htmlAttrs</code> and a global <code>head</code> apply to every page and merge with the page ones (the page wins for scalars; arrays sum, global first):',
        'Um <code>htmlAttrs</code> global e um <code>head</code> global valem para toda página e se fundem com os da página (a página vence nos escalares; arrays somam, global primeiro):',
      ),
      code(
        `createPages({
  pages,
  lang: 'en',
  htmlAttrs: { 'data-app': 'tupik' },
  head: {
    description: 'Shared description',
    styles: ['/shared.css'],
    links: [{ rel: 'icon', href: '/favicon.ico' }],
    scripts: [{ src: '/analytics.js', type: 'module' }],
  },
});`,
        'src/server.ts',
      ),
      list(
        l(
          '<code>createPages({ trailingSlash })</code> sets the canonical URL policy: <code>\'never\'</code> (default) or <code>\'always\'</code>.',
          '<code>createPages({ trailingSlash })</code> define a política de barra final canônica: <code>\'never\'</code> (padrão) ou <code>\'always\'</code>.',
        ),
        l(
          'With <code>\'always\'</code>, <code>/about</code> answers <code>308</code> to <code>/about/</code> (query preserved); the catchall parameter never keeps the trailing slash.',
          'Com <code>\'always\'</code>, <code>/about</code> responde <code>308</code> para <code>/about/</code> (query preservada); o parâmetro catchall nunca guarda a barra final.',
        ),
        l(
          'Prerendered files, <code>404.html</code>, <code>sitemap.xml</code> and <code>LayoutPage.path</code> use the canonical form.',
          'Arquivos prerenderizados, <code>404.html</code>, <code>sitemap.xml</code> e <code>LayoutPage.path</code> usam a forma canônica.',
        ),
      ),
    ),
    section(
      l('CSS in an app', 'CSS em um app'),
      p(
        'Import the stylesheets in both the client and the server entry points; the built URLs go into <code>assets.styles</code>, and <code>renderPage</code> emits a <code>&lt;link rel="stylesheet"&gt;</code> for each before the page styles:',
        'Importe as folhas no entry do cliente e do servidor; as URLs geradas vão em <code>assets.styles</code>, e <code>renderPage</code> emite um <code>&lt;link rel="stylesheet"&gt;</code> para cada uma antes dos estilos da página:',
      ),
      code(
        `// src/client.ts and src/server.ts
import './styles/global.css';
import './styles/pages.css';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets: { styles: ['/assets/global.css', '/assets/pages.css'] },
});`,
        'src/server.ts',
      ),
    ),
    section(
      l('Layouts and error pages', 'Layouts e páginas de erro'),
      code(snippet.layoutSnippet, 'src/pages/_layout.tsx'),
      p(
        'A <code>_layout.tsx</code> that default-exports <code>defineLayout(...)</code> wraps every page in its folder and below; nested layouts wrap from the outside in. A plain shared component in <code>_layout.tsx</code> is left alone.',
        'Um <code>_layout.tsx</code> que exporta <code>defineLayout(...)</code> por padrão envolve toda página da pasta e abaixo; layouts aninhados envolvem de fora para dentro. Um componente comum em <code>_layout.tsx</code> fica como está.',
      ),
      p(
        'The layout also receives <code>page</code> with the resolved <code>title</code>, the request <code>path</code>, the route <code>params</code> and the <code>props</code> already cut to the schema. A layout that only uses <code>children</code> keeps working unchanged.',
        'O layout também recebe <code>page</code> com o <code>title</code> resolvido, o <code>path</code> da requisição, os <code>params</code> da rota e as <code>props</code> já cortadas ao schema. Um layout que só usa <code>children</code> continua funcionando sem mudança.',
      ),
      p(
        '<code>pages/_404.tsx</code> renders for <code>notFound()</code> and, with <code>app.notFound(pages.notFound)</code>, for any unknown URL a browser asks for. <code>pages/_500.tsx</code> renders when a page throws; the error is logged and its message never reaches the HTML. API clients keep the JSON answers.',
        '<code>pages/_404.tsx</code> aparece para <code>notFound()</code> e, com <code>app.notFound(pages.notFound)</code>, para qualquer URL desconhecida que o navegador peça. <code>pages/_500.tsx</code> aparece quando uma página lança erro; o erro vai para o log e a mensagem nunca chega ao HTML. Clientes de API continuam recebendo JSON.',
      ),
    ),
    section(
      l('Forms', 'Formulários'),
      code(snippet.actionSnippet, 'src/pages/sign-in.tsx'),
      list(
        l(
          'The form posts to the page URL. A post from another site is refused with 403 (<code>Sec-Fetch-Site</code> and <code>Origin</code>); behind a proxy, list your public origins in <code>origins</code>.',
          'O formulário envia para a URL da página. Um envio vindo de outro site é recusado com 403 (<code>Sec-Fetch-Site</code> e <code>Origin</code>); atrás de proxy, liste suas origens públicas em <code>origins</code>.',
        ),
        l(
          'Urlencoded and multipart bodies up to <code>formLimit</code> (1 MiB by default): 413 past it, 415 for another media type.',
          'Corpos urlencoded e multipart até <code>formLimit</code> (1 MiB por padrão): 413 acima disso, 415 para outro tipo.',
        ),
        l(
          'The <code>input</code> schema validates the fields before <code>handle</code>. On failure the page renders again with status 422 and <code>form</code>: the errors and the values typed, without the fields marked <code>secret</code>.',
          'O schema <code>input</code> valida os campos antes do <code>handle</code>. Se falhar, a página renderiza de novo com status 422 e <code>form</code>: os erros e os valores digitados, sem os campos marcados <code>secret</code>.',
        ),
        l(
          '<code>handle</code> returns a redirect, <code>actionError(...)</code> to show a message, or nothing for a 303 back to the page. <code>action.access</code> defaults to the page <code>access</code>.',
          'O <code>handle</code> devolve um redirecionamento, <code>actionError(...)</code> para mostrar uma mensagem, ou nada para um 303 de volta à página. O <code>action.access</code> usa o <code>access</code> da página por padrão.',
        ),
      ),
      note(
        'With a cookie session, also use the <code>csrf</code> middleware from <code>@tupik/middleware</code>: the origin check covers browsers, the token covers the rest.',
        'Com sessão por cookie, use também o middleware <code>csrf</code> do <code>@tupik/middleware</code>: a checagem de origem cobre os navegadores, o token cobre o resto.',
      ),
    ),
    section(
      l('Islands', 'Ilhas'),
      code(snippet.islandSnippet, 'src/islands/Counter.tsx'),
      code(snippet.clientSnippet, 'src/client.ts'),
      p(
        'The island renders on the server inside <code>&lt;tupik-island&gt;</code> and hydrates in the browser. Its props are public JSON: secrets are already cut before they get there, and <code>children</code> cannot be passed.',
        'A ilha renderiza no servidor dentro de <code>&lt;tupik-island&gt;</code> e hidrata no navegador. As props dela são JSON público: segredos já saíram antes de chegar ali, e <code>children</code> não pode ser passado.',
      ),
      code(snippet.hydrateSnippet, 'src/islands/Comments.tsx'),
      table(
        l('When an island hydrates', 'Quando a ilha hidrata'),
        [l('hydrate', 'hydrate'), l('Moment', 'Momento')],
        [
          ['<code>load</code>', l('at once (default)', 'na hora (padrão)')],
          ['<code>idle</code>', l('when the browser is idle', 'quando o navegador está ocioso')],
          ['<code>visible</code>', l('when it scrolls near the viewport', 'quando chega perto da área visível')],
          ['<code>media</code>', l('when the <code>media</code> query matches', 'quando a consulta <code>media</code> bate')],
        ],
      ),
    ),
    section(
      l('Navigation', 'Navegação'),
      code(snippet.navigationSnippet, 'src/app.ts'),
      p(
        'Both are plain HTML in the head, with no JavaScript. Browsers without support ignore them. Mark a link with <code>data-no-prefetch</code> (sign out, a heavy report) to keep it out; under a CSP, the speculation rules need <code>script-src \'inline-speculation-rules\'</code>.',
        'Os dois são HTML no head, sem JavaScript. Navegadores sem suporte ignoram. Marque um link com <code>data-no-prefetch</code> (sair, um relatório pesado) para deixá-lo de fora; com CSP, as speculation rules pedem <code>script-src \'inline-speculation-rules\'</code>.',
      ),
    ),
    section(
      l('Content and images', 'Conteúdo e imagens'),
      code(snippet.contentSnippet, 'src/content/posts.ts'),
      p(
        'Each Markdown file is parsed once at startup: the frontmatter is validated by <code>schema</code> and cut to it like page props, so a <code>secret</code> field never leaves, and a bad file fails with its name. Entries with <code>draft: true</code> are left out unless <code>drafts</code> is on.',
        'Cada arquivo Markdown é lido uma vez na subida: o frontmatter é validado pelo <code>schema</code> e cortado a ele como as props de página, então um campo <code>secret</code> nunca sai, e um arquivo errado falha com o nome dele. Entradas com <code>draft: true</code> ficam de fora, a não ser com <code>drafts</code> ligado.',
      ),
      code(snippet.imageSnippet, 'src/pages/index.tsx'),
      p(
        '<code>Image</code> requires <code>width</code> and <code>height</code>, so the page does not jump while it loads. It is lazy unless <code>priority</code>; with <code>widths</code> and a <code>loader</code> (<code>cloudflareImages</code>, <code>queryLoader</code> or yours) it writes a <code>srcset</code>.',
        'O <code>Image</code> exige <code>width</code> e <code>height</code>, então a página não pula enquanto carrega. É preguiçoso, a não ser com <code>priority</code>; com <code>widths</code> e um <code>loader</code> (<code>cloudflareImages</code>, <code>queryLoader</code> ou o seu) gera um <code>srcset</code>.',
      ),
    ),
    section(
      l('Static pages and the dev panel', 'Páginas estáticas e o painel do dev'),
      code(snippet.prerenderSnippet, 'src/pages/blog/[slug].tsx'),
      p(
        'After <code>vite build</code>, each page with <code>prerender</code> is rendered to <code>dist/client/&lt;path&gt;/index.html</code>, served by <code>withStatic</code> or Workers Assets before the app. Only public pages can be prerendered, because a static file has no access check.',
        'Depois do <code>vite build</code>, cada página com <code>prerender</code> vira <code>dist/client/&lt;caminho&gt;/index.html</code>, servido pelo <code>withStatic</code> ou pelo Workers Assets antes do app. Só páginas públicas podem ser estáticas, porque um arquivo estático não tem checagem de acesso.',
      ),
      p(
        'With <code>dev: true</code> (or <code>overlay: true</code>), every page shows a small panel: its access rule, who may post its form, the props it received with their data class and the fields the cut removed.',
        'Com <code>dev: true</code> (ou <code>overlay: true</code>), cada página mostra um painel pequeno: a regra de acesso, quem pode enviar o formulário, as props recebidas com a classe de dado e os campos que o corte tirou.',
      ),
    ),

    section(
      l('Static files and 404.html', 'Arquivos estáticos e 404.html'),
      p(
        '<code>staticPaths</code> adds paths produced by ordinary app routes to the static build:',
        '<code>staticPaths</code> adiciona ao build estático caminhos produzidos por rotas comuns do app:',
      ),
      code(
        `createPages({
  pages,
  staticPaths: () => ['/llms.txt', '/og/home.png', '/docs/readme.md'],
});`,
        'src/app.ts',
      ),
      list(
        l(
          'A path with an extension is written as bytes at the same path, with any content type.',
          'Um caminho com extensão é gravado em bytes no mesmo caminho, com qualquer tipo de conteúdo.',
        ),
        l(
          'A path without an extension still needs a 200 HTML answer and becomes <code>&lt;path&gt;/index.html</code>.',
          'Um caminho sem extensão ainda precisa de uma resposta 200 HTML e vira <code>&lt;path&gt;/index.html</code>.',
        ),
        l(
          'With a <code>_404</code> page, the build also writes <code>404.html</code> by requesting an unknown path and accepting only a 404 HTML answer.',
          'Com uma página <code>_404</code>, o build também grava <code>404.html</code> pedindo um caminho desconhecido e aceitando só uma resposta 404 HTML.',
        ),
        l(
          '<code>StaticFile</code> has <code>path</code>, <code>file</code>, <code>body</code> and <code>contentType</code>; <code>body</code> is a string for HTML and bytes for other files.',
          '<code>StaticFile</code> tem <code>path</code>, <code>file</code>, <code>body</code> e <code>contentType</code>; <code>body</code> é string para HTML e bytes para os demais arquivos.',
        ),
      ),
    ),

    section(
      l('Markdown, redirects and sitemap', 'Markdown, redirecionamentos e sitemap'),
      p(
        'The built-in Markdown renderer handles GFM tables with per-column alignment, images with lazy loading, and unique heading ids. Raw HTML is escaped, and links or images accept only http, https, mailto, anchors and relative paths.',
        'O renderizador Markdown embutido cobre tabelas GFM com alinhamento por coluna, imagens com carregamento preguiçoso e ids únicos de título. HTML cru é escapado, e links ou imagens aceitam apenas http, https, mailto, âncoras e caminhos relativos.',
      ),
      code(
        `import { renderMarkdownWithToc } from '@tupik/pages/content';

const { html, toc } = renderMarkdownWithToc('# Intro\\n\\n## Install');`,
        'src/content.ts',
      ),
      p(
        'A collection always carries <code>toc</code>, and the same options are available as <code>markdown</code>. Tables use a header row plus a separator such as <code>| --- | :---: |</code>.',
        'Uma coleção sempre traz <code>toc</code>, e as mesmas opções ficam em <code>markdown</code>. Tabelas usam uma linha de cabeçalho mais um separador como <code>| --- | :---: |</code>.',
      ),
      code(
        `createPages({
  pages,
  redirects: { '/old': '/new' },
  sitemap: { origin: 'https://tupik.org' },
});`,
        'src/app.ts',
      ),
      list(
        l(
          'Each redirect answers GET and HEAD with a 308, and the static build writes <code>_redirects</code> for Cloudflare Pages and Netlify.',
          'Cada redirecionamento responde GET e HEAD com 308, e o build estático grava <code>_redirects</code> para Cloudflare Pages e Netlify.',
        ),
        l(
          '<code>sitemap.xml</code> lists every prerendered page as an absolute URL, without static files or <code>404.html</code>.',
          '<code>sitemap.xml</code> lista cada página pré-renderizada como URL absoluta, sem arquivos estáticos nem <code>404.html</code>.',
        ),
        l(
          'Origins are paths, destinations may also be absolute https URLs, and the sitemap origin has no trailing slash.',
          'As origens são caminhos, os destinos também podem ser URLs https absolutas, e a origem do sitemap não tem barra final.',
        ),
      ),
    ),
    section(
      l('Vite plugin', 'Plugin do Vite'),
      table(
        l('tupikPages options', 'opções do tupikPages'),
        [l('Option', 'Opção'), l('Default', 'Padrão'), l('Effect', 'Efeito')],
        [
          ['<code>server</code>', '<code>src/server.ts</code>', l('Server entry, which default-exports <code>{ fetch }</code>.', 'Entrada do servidor, que exporta <code>{ fetch }</code> por padrão.')],
          ['<code>client</code>', '<code>src/client.ts</code>', l('Client entry that hydrates the islands.', 'Entrada do cliente que hidrata as ilhas.')],
          ['<code>outDir</code>', '<code>dist</code>', l('Client in <code>dist/client</code>, server in <code>dist/server/server.mjs</code>.', 'Cliente em <code>dist/client</code>, servidor em <code>dist/server/server.mjs</code>.')],
          ['<code>target</code>', '<code>node</code>', l('<code>node</code> or <code>workers</code> for the server build.', '<code>node</code> ou <code>workers</code> no build do servidor.')],
          ['<code>prerender</code>', l('on for <code>node</code>', 'ligado no <code>node</code>'), l('Write <code>prerender</code> pages, <code>staticPaths</code> files and <code>404.html</code> after the build.', 'Grava páginas com <code>prerender</code>, arquivos de <code>staticPaths</code> e <code>404.html</code> depois do build.')],
        ],
      ),
      p(
        'In dev, <code>vite</code> answers every page through the server entry. <code>vite build</code> builds the client first, then the server, which reads the asset URLs from the client manifest through <code>virtual:tupik-pages/assets</code>.',
        'No dev, o <code>vite</code> responde cada página pela entrada do servidor. O <code>vite build</code> gera primeiro o cliente e depois o servidor, que lê as URLs dos assets do manifesto do cliente por <code>virtual:tupik-pages/assets</code>.',
      ),
    ),
    section(
      l('Deploy', 'Deploy'),
      p('On Node.js, <code>withStatic</code> serves the client files and falls back to the app:', 'No Node.js, o <code>withStatic</code> serve os arquivos do cliente e passa o resto ao app:'),
      code(snippet.node, 'server.mjs'),
      p(
        'On Cloudflare Workers, build with <code>tupikPages({ target: \'workers\' })</code> and let Workers Assets serve the client:',
        'No Cloudflare Workers, gere com <code>tupikPages({ target: \'workers\' })</code> e deixe o Workers Assets servir o cliente:',
      ),
      code(snippet.workers, 'wrangler.jsonc'),
      p(
        'Keep <code>html_handling: \'drop-trailing-slash\'</code> with the default <code>trailingSlash: \'never\'</code>. With <code>trailingSlash: \'always\'</code>, use <code>auto-trailing-slash</code> or <code>force-trailing-slash</code> instead. <code>_headers</code> and <code>_redirects</code> in <code>dist/client</code> apply only to static asset responses, not to responses the Worker renders.',
        'Mantenha <code>html_handling: \'drop-trailing-slash\'</code> com o padrão <code>trailingSlash: \'never\'</code>. Com <code>trailingSlash: \'always\'</code>, use <code>auto-trailing-slash</code> ou <code>force-trailing-slash</code>. Os <code>_headers</code> e <code>_redirects</code> em <code>dist/client</code> valem só para respostas de arquivos estáticos, não para respostas que o Worker renderiza.',
      ),
    ),
    section(
      l('Limits of the preview', 'Limites da prévia'),
      list(
        l('No API routes inside <code>pages</code>: register them as Tupik modules next to it.', 'Sem rotas de API dentro de <code>pages</code>: registre como módulos Tupik ao lado.'),
        l('Preact, rendered whole with <code>renderToString</code>: no streaming or Suspense.', 'Preact, renderizado inteiro com <code>renderToString</code>: sem streaming nem Suspense.'),
        l('View transitions work between full page loads; there is no client-side router.', 'As transições funcionam entre carregamentos de página inteiros; não há roteador no cliente.'),
        l(
          '<code>pii</code> and <code>health</code> fields are rendered and marked for audit; only <code>secret</code> is removed.',
          'Campos <code>pii</code> e <code>health</code> são renderizados e marcados para auditoria; só <code>secret</code> é removido.',
        ),
      ),
      p(
        'A complete app lives in <a href="https://github.com/CodeHamper/tupikjs/tree/main/examples/pages-preact"><code>examples/pages-preact</code></a>.',
        'Um app completo está em <a href="https://github.com/CodeHamper/tupikjs/tree/main/examples/pages-preact"><code>examples/pages-preact</code></a>.',
      ),
    ),
  ],
};

export const pagesGuides: readonly ContentGuide[] = [pages];
