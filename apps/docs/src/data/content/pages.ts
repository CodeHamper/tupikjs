import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import * as snippet from './pages-snippets';
import { pagesBuildSections } from './pages-build';
import { pagesContentSections } from './pages-content';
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
          'A saída do loader é cortada ao schema de <code>props</code>: campos não declarados são removidos, e campos <code>secret</code> nunca chegam ao HTML.',
        ),
        l(
          'Islands hydrate only where they render: a page without islands ships no island JavaScript.',
          'Ilhas hidratam só onde aparecem: uma página sem ilhas não envia JavaScript de ilha.',
        ),
        l(
          'Forms post to the page itself: same-origin check, size limit and validation before your code, and the password never echoed back.',
          'Formulários enviam para a própria página. Antes do seu código, rodam a checagem de origem, o limite de tamanho e a validação, e a senha nunca volta ao navegador.',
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
        'O loader pode devolver uma <code>Response</code> (ou <code>ctx.redirect(...)</code>) no lugar da página, ou chamar <code>notFound()</code> para renderizar o <code>_404</code>. Com <code>dev: true</code>, um segredo devolvido lança um erro em vez de ser cortado em silêncio.',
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
        'Rotas fixas vêm antes de parâmetros, e parâmetros antes de curingas. Dois arquivos para a mesma rota são recusados na inicialização.',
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
          '<code>htmlAttrs</code> vão no <code>&lt;html&gt;</code>; um <code>lang</code> definido ali tem prioridade sobre o do <code>createPages</code>.',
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
          '<code>scripts</code> in a page head links files only, as <code>{ src, type?: \'module\', async?, crossorigin? }</code> where <code>src</code> is a path on the site starting with <code>/</code>. Inline code belongs to the global <code>createPages({ head })</code>, where an <code>inline</code> script writes <code>&lt;/</code> as <code>&lt;\\/</code>; a page or layout head that declares it is rejected. A layout head (<code>defineLayout(Component, { head })</code>) follows the page rules.',
          'Em um head de página, <code>scripts</code> aceita só arquivos, como <code>{ src, type?: \'module\', async?, crossorigin? }</code>, com <code>src</code> sendo um caminho do site que começa com <code>/</code>. Código inline vai no <code>createPages({ head })</code> global, onde um script <code>inline</code> escreve <code>&lt;/</code> como <code>&lt;\\/</code>; um head de página ou de layout que declare código inline é recusado. O head de layout (<code>defineLayout(Component, { head })</code>) segue as regras da página.',
        ),
      ),
    ),
    section(
      l('Global head and html attributes', 'Head e atributos html globais'),
      p(
        'A global <code>htmlAttrs</code> and a global <code>head</code> apply to every page and merge with the page ones (the page wins for scalars; arrays sum, global first):',
        'Um <code>htmlAttrs</code> global e um <code>head</code> global valem para toda página e se fundem com os da página (nos valores escalares, vale o da página; os arrays são somados, com o global primeiro):',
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
    scripts: [
      { src: '/analytics.js', type: 'module' },
      { src: 'https://cdn.example.com/widget.js', async: true, crossorigin: 'anonymous' },
    ],
  },
});`,
        'src/server.ts',
      ),
      list(
        l(
          'Layout heads sit between the global head and the page head. Styles, links and scripts accumulate in that order: global, outer layouts, inner layouts, page.',
          'Os heads de layout ficam entre o head global e o da página. Estilos, links e scripts se acumulam nessa ordem: global, layouts de fora, layouts de dentro, página.',
        ),
        l(
          '<code>async</code> and <code>crossorigin</code> (<code>\'anonymous\'</code> or <code>\'use-credentials\'</code>) work on script files in any head. Only the global head may link a script from another host or hold <code>inline</code> code.',
          '<code>async</code> e <code>crossorigin</code> (<code>\'anonymous\'</code> ou <code>\'use-credentials\'</code>) valem para arquivos de script em qualquer head. Só o head global pode carregar um script de outro host ou ter código <code>inline</code>.',
        ),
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
        'Um <code>_layout.tsx</code> que exporta <code>defineLayout(...)</code> por padrão envolve todas as páginas da pasta e das subpastas; layouts aninhados envolvem de fora para dentro. Um componente comum em <code>_layout.tsx</code> fica como está.',
      ),
      p(
        'The layout also receives <code>page</code> with the resolved <code>title</code>, the request <code>path</code>, the route <code>params</code> and the <code>props</code> already cut to the schema. A layout that only uses <code>children</code> keeps working unchanged.',
        'O layout também recebe <code>page</code> com o <code>title</code> resolvido, o <code>path</code> da requisição, os <code>params</code> da rota e as <code>props</code> já cortadas ao schema. Um layout que só usa <code>children</code> continua funcionando sem mudança.',
      ),
      p(
        '<code>pages/_404.tsx</code> renders for <code>notFound()</code> and, with <code>app.notFound(pages.notFound)</code>, for any unknown URL a browser asks for. <code>pages/_500.tsx</code> renders when a page throws; the error is logged and its message never reaches the HTML. API clients keep the JSON answers.',
        '<code>pages/_404.tsx</code> aparece para <code>notFound()</code> e, com <code>app.notFound(pages.notFound)</code>, para qualquer URL desconhecida que o navegador peça. <code>pages/_500.tsx</code> aparece quando uma página lança um erro; o erro vai para o log e a mensagem nunca chega ao HTML. Clientes de API continuam recebendo JSON.',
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
        'A ilha renderiza no servidor dentro de <code>&lt;tupik-island&gt;</code> e hidrata no navegador. As props dela são JSON público: os segredos já foram removidos antes de chegar ali, e <code>children</code> não pode ser passado.',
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
      l('Islands that talk to each other', 'Ilhas que conversam entre si'),
      p(
        'Each island hydrates as its own root, so two islands share nothing through the component tree. They are still modules of one client bundle: a module both import is one instance in the page. Keep the shared state there, and give each island its first value as a prop.',
        'Cada ilha hidrata como uma raiz própria, então duas ilhas não compartilham nada pela árvore de componentes. Mas elas são módulos do mesmo bundle do cliente: um módulo que as duas importam é uma instância só na página. Guarde ali o estado compartilhado, e dê a cada ilha o primeiro valor como prop.',
      ),
      code(snippet.islandStoreSnippet, 'src/islands/cart-store.ts'),
      p(
        'A <code>CustomEvent</code> on <code>document</code> does the same without a shared import, and also reaches code that is not an island, such as a vanilla script of the page:',
        'Um <code>CustomEvent</code> no <code>document</code> faz o mesmo sem um import em comum, e também alcança código que não é ilha, como um script vanilla da página:',
      ),
      code(snippet.islandEventsSnippet, 'src/islands/cart-events.ts'),
      list(
        l(
          '<strong>Hydration order is not fixed.</strong> An island marked <code>idle</code>, <code>visible</code> or <code>media</code> hydrates later, and an event fired before it subscribed is gone. The store keeps the current value and <code>useStore</code> reads it on mount; with events alone, keep the last value where a late island can read it.',
          '<strong>A ordem de hidratação não é fixa.</strong> Uma ilha marcada <code>idle</code>, <code>visible</code> ou <code>media</code> hidrata depois, e um evento disparado antes de ela se inscrever se perde. O store guarda o valor atual e o <code>useStore</code> lê na montagem; só com eventos, guarde o último valor onde a ilha atrasada consiga ler.',
        ),
        l(
          '<strong>The server has no store.</strong> A server module is shared by every request: never write to a store while rendering on the server, only in an effect or an event handler. The first client render must match the server HTML, so <code>useStore</code> starts from the prop.',
          '<strong>O servidor não tem store.</strong> Um módulo do servidor é compartilhado por todas as requisições: nunca escreva num store durante a renderização no servidor, só num effect ou num handler de evento. A primeira renderização no cliente precisa bater com o HTML do servidor, então o <code>useStore</code> parte da prop.',
        ),
        l(
          '<strong>Global scope.</strong> The store and the events live in the page: every island and every script of it can read and write them. Put nothing there that island props could not carry, prefix event names and treat <code>detail</code> as input.',
          '<strong>Escopo global.</strong> O store e os eventos vivem na página: toda ilha e todo script dela podem ler e escrever. Não ponha ali nada que as props de uma ilha não pudessem carregar, use prefixo nos nomes de evento e trate o <code>detail</code> como entrada.',
        ),
        l(
          '<strong>Navigation resets it.</strong> Each page is a document: state that must survive a link goes to the server (a cookie, a session) or to <code>sessionStorage</code>, read in an effect.',
          '<strong>A navegação zera tudo.</strong> Cada página é um documento: o estado que precisa sobreviver a um link vai para o servidor (um cookie, uma sessão) ou para o <code>sessionStorage</code>, lido num effect.',
        ),
      ),
    ),
    section(
      l('Navigation', 'Navegação'),
      code(snippet.navigationSnippet, 'src/app.ts'),
      p(
        'Both are plain HTML in the head, with no JavaScript. Browsers without support ignore them. Mark a link with <code>data-no-prefetch</code> (sign out, a heavy report) to keep it out.',
        'Os dois são HTML no head, sem JavaScript. Navegadores sem suporte ignoram os dois. Marque um link com <code>data-no-prefetch</code> (sair, um relatório pesado) para deixá-lo de fora.',
      ),
      p(
        'By default the rules are an inline script, which a CSP allows only with <code>script-src \'inline-speculation-rules\'</code>. For a strict <code>script-src</code>, set <code>prefetchRules: \'header\'</code>: the app serves <code>/speculation-rules.json</code> and answers with a <code>Speculation-Rules</code> header, and the static build writes the same file and header. <code>createPages</code> refuses the inline default under a <code>headers</code> CSP that would block it.',
        'Por padrão as regras são um script inline, que uma CSP só permite com <code>script-src \'inline-speculation-rules\'</code>. Para um <code>script-src</code> estrito, use <code>prefetchRules: \'header\'</code>: o app serve <code>/speculation-rules.json</code> e responde com o cabeçalho <code>Speculation-Rules</code>, e o build estático grava o mesmo arquivo e cabeçalho. O <code>createPages</code> recusa o padrão inline quando uma CSP em <code>headers</code> o bloquearia.',
      ),
      p(
        'The default document also writes two inline <code>&lt;style&gt;</code> blocks: <code>tupik-island{display:contents}</code> on every page, and <code>@view-transition{navigation:auto}</code> when <code>viewTransitions</code> is on. <code>INLINE_STYLE_HASHES.island</code> and <code>INLINE_STYLE_HASHES.viewTransition</code> are their SHA-256 source expressions: put the ones the site uses in <code>style-src</code> (or <code>style-src-elem</code>). With the default document, <code>createPages</code> refuses a <code>headers</code> CSP that blocks them and names the missing hash or hashes.',
        'O documento padrão também grava dois blocos <code>&lt;style&gt;</code> inline: <code>tupik-island{display:contents}</code> em toda página e <code>@view-transition{navigation:auto}</code> quando <code>viewTransitions</code> está ligado. <code>INLINE_STYLE_HASHES.island</code> e <code>INLINE_STYLE_HASHES.viewTransition</code> são as expressões SHA-256 de cada um: ponha as que o site usa em <code>style-src</code> (ou <code>style-src-elem</code>). Com o documento padrão, o <code>createPages</code> recusa uma CSP em <code>headers</code> que os bloqueie e cita o hash ou os hashes que faltam.',
      ),
    ),
    ...pagesContentSections,
    ...pagesBuildSections,
  ],
};

export const pagesGuides: readonly ContentGuide[] = [pages];
