import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import * as snippet from './migration-snippets';

/** Guia de migração de Astro e Next.js para o Tupik Pages: o que tem equivalente, o que não tem e como migrar aos poucos. */

const HEAD = [l('You have', 'Você tem'), l('In Tupik', 'No Tupik'), l('Notes', 'Observações')];

const migration: ContentGuide = {
  slug: 'migration',
  lead: l(
    'Move a site from Astro or Next.js to Tupik Pages one route family at a time: what maps directly, what needs a recipe, what does not migrate, and how to keep every URL working while both builds run side by side.',
    'Leve um site do Astro ou do Next.js para o Tupik Pages uma família de rotas por vez: o que tem equivalente direto, o que pede uma receita, o que não migra e como manter toda URL funcionando enquanto os dois builds rodam lado a lado.',
  ),
  sections: [
    section(
      l('Is your site a good fit?', 'O seu site é um bom candidato?'),
      p(
        'Tupik Pages renders Preact on the server, hydrates only the islands you mark and writes static HTML for the pages that ask for it. Every page declares who may open it, and the data a loader returns is cut to the schema the page declares.',
        'O Tupik Pages renderiza Preact no servidor, hidrata só as ilhas que você marca e grava como HTML estático as páginas que pedem isso. Toda página declara quem pode abri-la, e o dado que o loader devolve é cortado ao schema que a página declara.',
      ),
      list(
        l('<strong>Ready today:</strong> content sites in Markdown (blog, docs, marketing), in one language or with one route tree per locale, static or server-rendered, with a few interactive components.', '<strong>Pronto hoje:</strong> sites de conteúdo em Markdown (blog, docs, marketing), em um idioma ou com uma árvore de rotas por idioma, estáticos ou renderizados no servidor, com poucos componentes interativos.'),
        l('<strong>Works with a recipe:</strong> React component libraries (through <code>preact/compat</code>), your own remark pipeline (asynchronous too), MDX compiled by your build, sizes and <code>srcset</code> for local images (with <code>sharp</code>), sites behind an old app during the move.', '<strong>Funciona com receita:</strong> bibliotecas de componentes React (via <code>preact/compat</code>), o seu próprio pipeline remark (assíncrono também), MDX compilado pelo seu build, dimensões e <code>srcset</code> de imagens locais (com <code>sharp</code>), sites atrás de um app antigo durante a mudança.'),
        l('<strong>Not a fit yet:</strong> islands in Vue or Svelte, images resized on request, translated URL segments, and apps built on React Server Components, streaming or a client-side router.', '<strong>Ainda não serve:</strong> ilhas em Vue ou Svelte, imagens redimensionadas sob demanda, segmentos de URL traduzidos, e apps construídos com React Server Components, streaming ou roteador no cliente.'),
      ),
      note(
        '<code>smartypants</code> and <code>transformInline</code> arrived in <code>@tupik/pages</code> 0.3.0, and the context of <code>transformInline</code> (<code>path</code>, <code>slug</code>, <code>heading</code>, <code>seen</code>) in 0.4.0. <code>slug: \'path\'</code>, <code>mapText</code>, <code>linkAttributes</code>, <code>bodyAttrs</code>, <code>jsonLd</code>, <code>media</code> on meta tags, <code>lastmod</code> and <code>exclude</code> in the sitemap, <code>@tupik/pages/feed</code> and <code>reactCompat</code> arrived in 0.5.0. The package changelog lists the version of every option.',
        '<code>smartypants</code> e <code>transformInline</code> chegaram no <code>@tupik/pages</code> 0.3.0, e o contexto do <code>transformInline</code> (<code>path</code>, <code>slug</code>, <code>heading</code>, <code>seen</code>) na 0.4.0. <code>slug: \'path\'</code>, <code>mapText</code>, <code>linkAttributes</code>, <code>bodyAttrs</code>, <code>jsonLd</code>, <code>media</code> nas meta tags, <code>lastmod</code> e <code>exclude</code> no sitemap, <code>@tupik/pages/feed</code> e <code>reactCompat</code> chegaram na 0.5.0. O changelog do pacote lista a versão de cada opção.',
      ),
      note(
        '<code>defineData</code>, <code>checkReferences</code>, <code>defineCollectionAsync</code>, MDX modules in <code>files</code>, the Markdown <code>image</code> option, <code>@tupik/pages/images</code>, <code>hydrate: \'only\'</code>, <code>createPages({ i18n })</code> with <code>localePath</code>, <code>prerenderConcurrency</code> and the dev render memo also arrived in <code>@tupik/pages</code> 0.5.0, and <code>create-tupik --from astro</code> in <code>create-tupik</code> 1.5.7.',
        '<code>defineData</code>, <code>checkReferences</code>, <code>defineCollectionAsync</code>, módulos MDX em <code>files</code>, a opção <code>image</code> do Markdown, <code>@tupik/pages/images</code>, <code>hydrate: \'only\'</code>, <code>createPages({ i18n })</code> com <code>localePath</code>, <code>prerenderConcurrency</code> e o memo de render em dev também chegaram no <code>@tupik/pages</code> 0.5.0, e o <code>create-tupik --from astro</code> no <code>create-tupik</code> 1.5.7.',
      ),
    ),
    section(
      l('Astro → Tupik', 'Astro → Tupik'),
      table(l('Astro features and their Tupik equivalents', 'Recursos do Astro e os equivalentes no Tupik'), HEAD, [
        [l('Pages in <code>src/pages/*.astro</code>', 'Páginas em <code>src/pages/*.astro</code>'), l('<code>src/pages/*.tsx</code> with <code>definePage</code>', '<code>src/pages/*.tsx</code> com <code>definePage</code>'), l('Same file routing (<code>[slug]</code>, <code>[...path]</code>). <code>access</code> is required; frontmatter code becomes <code>load</code>, cut to <code>props</code>.', 'Mesmo roteamento por arquivo (<code>[slug]</code>, <code>[...path]</code>). <code>access</code> é obrigatório; o código do frontmatter vira <code>load</code>, cortado às <code>props</code>.')],
        [l('Layouts', 'Layouts'), l('<code>_layout.tsx</code> with <code>defineLayout</code>', '<code>_layout.tsx</code> com <code>defineLayout</code>'), l('One per folder, nested by the folder tree. <code>_404.tsx</code> and <code>_500.tsx</code> are the error pages.', 'Um por pasta, aninhados pela árvore de pastas. <code>_404.tsx</code> e <code>_500.tsx</code> são as páginas de erro.')],
        [l('Content collections (Markdown)', 'Content collections (Markdown)'), l('<code>defineCollection</code> from <code>@tupik/pages/content</code>', '<code>defineCollection</code> do <code>@tupik/pages/content</code>'), l('Keep your schema: <code>s.object</code> from <code>@tupik/schema/builders</code>, or Zod. <code>slug: \'path\'</code> for subfolders. Dates stay strings: use <code>s.string({ format: \'date\' })</code> (with Zod, <code>z.coerce.date()</code>). Entries sort by <code>date</code>, newest first.', 'Mantenha o seu schema: <code>s.object</code> de <code>@tupik/schema/builders</code>, ou Zod. <code>slug: \'path\'</code> para subpastas. Datas continuam strings: use <code>s.string({ format: \'date\' })</code> (com Zod, <code>z.coerce.date()</code>). As entradas são ordenadas por <code>date</code>, a mais nova primeiro.')],
        [l('Data collections, <code>reference()</code>', 'Data collections, <code>reference()</code>'), l('<code>defineData</code> and <code>checkReferences</code>', '<code>defineData</code> e <code>checkReferences</code>'), l('One JSON or YAML file per entry, validated by any Standard Schema. A reference is a plain slug field; <code>checkReferences</code> fails at startup with the collection, the entry and the field of each broken one.', 'Um arquivo JSON ou YAML por entrada, validado por qualquer Standard Schema. Uma referência é um campo simples com o slug. O <code>checkReferences</code> falha na inicialização e informa a coleção, a entrada e o campo de cada referência quebrada.')],
        ['MDX', l('<code>@mdx-js/rollup</code> in your build; the entry has <code>Content</code>', '<code>@mdx-js/rollup</code> no seu build; a entrada tem <code>Content</code>'), l('There is no compiler in the package: <code>files</code> takes the compiled module, <code>{ default, frontmatter }</code>. Use <code>jsxImportSource: \'preact\'</code> and <code>mdExtensions: []</code>, and <code>export const frontmatter</code> in the file. Such an entry has no <code>html</code> or <code>toc</code>.', 'Não há compilador no pacote: <code>files</code> aceita o módulo compilado, <code>{ default, frontmatter }</code>. Use <code>jsxImportSource: \'preact\'</code> e <code>mdExtensions: []</code>, e <code>export const frontmatter</code> no arquivo. Uma entrada assim não tem <code>html</code> nem <code>toc</code>.')],
        [l('remark and rehype plugins', 'Plugins remark e rehype'), l('Built-in renderer options, or your own <code>render</code>', 'Opções do renderizador embutido, ou o seu próprio <code>render</code>'), l('<code>slugs: \'github\'</code>, <code>smartypants</code>, <code>transformInline</code> with <code>mapText</code> and <code>linkAttributes</code> replace the common plugins. A custom <code>render</code> in <code>defineCollection</code> is synchronous; for async plugins such as Shiki use <code>defineCollectionAsync</code> and await it once. See <a href="/docs/markdown/">Markdown</a>.', '<code>slugs: \'github\'</code>, <code>smartypants</code>, <code>transformInline</code> com <code>mapText</code> e <code>linkAttributes</code> substituem os plugins comuns. Um <code>render</code> próprio no <code>defineCollection</code> é síncrono; para plugins assíncronos como o Shiki use <code>defineCollectionAsync</code> e aguarde uma vez. Veja <a href="/docs/markdown/">Markdown</a>.')],
        [l('<code>astro:assets</code>, <code>&lt;Image&gt;</code>', '<code>astro:assets</code>, <code>&lt;Image&gt;</code>'), l('<code>Image</code> from <code>@tupik/pages/image</code>', '<code>Image</code> do <code>@tupik/pages/image</code>'), l('It builds URLs and <code>srcset</code> for an image service (<code>cloudflareImages</code>, <code>queryLoader</code>). For local files, <code>tupikImages()</code> from <code>@tupik/pages/images</code> reads the sizes at build time and can write narrower copies (it needs <code>sharp</code>, an optional peer). The Markdown <code>image</code> option puts <code>width</code>, <code>height</code> and <code>srcset</code> on images in the text.', 'Monta URLs e <code>srcset</code> para um serviço de imagens (<code>cloudflareImages</code>, <code>queryLoader</code>). Para arquivos locais, o <code>tupikImages()</code> do <code>@tupik/pages/images</code> lê as dimensões no build e pode gravar cópias mais estreitas (precisa do <code>sharp</code>, peer opcional). A opção <code>image</code> do Markdown põe <code>width</code>, <code>height</code> e <code>srcset</code> nas imagens do texto.')],
        [l('Islands (<code>client:load</code>, <code>client:idle</code>, <code>client:visible</code>, <code>client:media</code>, <code>client:only</code>)', 'Ilhas (<code>client:load</code>, <code>client:idle</code>, <code>client:visible</code>, <code>client:media</code>, <code>client:only</code>)'), l('<code>island(name, Component, { hydrate })</code>', '<code>island(name, Component, { hydrate })</code>'), l('Preact only (React libraries through <code>reactCompat</code>). Props are plain JSON, without children; islands do not nest. <code>hydrate: \'only\'</code> is <code>client:only</code>: the server writes an empty wrapper and the client mounts the component.', 'Só Preact (bibliotecas React via <code>reactCompat</code>). As props são JSON puro, sem children; ilhas não se aninham. <code>hydrate: \'only\'</code> é o <code>client:only</code>: o servidor grava um wrapper vazio e o cliente monta o componente.')],
        [l('i18n routing', 'Roteamento i18n'), l('<code>createPages({ i18n })</code> and <code>localePath</code>', '<code>createPages({ i18n })</code> e <code>localePath</code>'), l('Every page is served once per locale (<code>/about</code>, <code>/pt/about</code>; <code>prefixDefault</code> prefixes the default too). The locale is <code>ctx.params.locale</code>, the <code>locale</code> prop and <code>page.locale</code>, and a page without parameters gets its <code>hreflang</code> links. <code>locale()</code> from <code>@tupik/middleware</code> still reads <code>Accept-Language</code>; there is no automatic redirect by language and no translated URL segments.', 'Toda página é servida uma vez por idioma (<code>/about</code>, <code>/pt/about</code>; <code>prefixDefault</code> prefixa o padrão também). O idioma é <code>ctx.params.locale</code>, a prop <code>locale</code> e <code>page.locale</code>, e uma página sem parâmetros ganha os links <code>hreflang</code>. O <code>locale()</code> do <code>@tupik/middleware</code> continua lendo o <code>Accept-Language</code>; não há redirect automático por idioma nem segmentos de URL traduzidos.')],
        [l('View transitions', 'View transitions'), l('<code>viewTransitions: true</code> and <code>prefetch</code>', '<code>viewTransitions: true</code> e <code>prefetch</code>'), l('Native cross-document transitions and speculation rules, with no JavaScript. No <code>transition:persist</code> and no client router.', 'Transições nativas entre documentos e speculation rules, sem JavaScript. Sem <code>transition:persist</code> e sem roteador no cliente.')],
        [l('<code>@astrojs/sitemap</code>', '<code>@astrojs/sitemap</code>'), l('<code>sitemap: { origin, lastmod, exclude }</code>', '<code>sitemap: { origin, lastmod, exclude }</code>'), l('Lists every prerendered page.', 'Lista toda página pré-renderizada.')],
        [l('<code>@astrojs/rss</code>', '<code>@astrojs/rss</code>'), l('<code>rssFeed</code> from <code>@tupik/pages/feed</code>', '<code>rssFeed</code> do <code>@tupik/pages/feed</code>'), l('Serve it from a route and list the path in <code>staticPaths</code>.', 'Sirva por uma rota e liste o caminho em <code>staticPaths</code>.')],
        [l('<code>&lt;head&gt;</code> in a layout', '<code>&lt;head&gt;</code> no layout'), l('<code>head</code> on the page, the layout or <code>createPages</code>', '<code>head</code> na página, no layout ou no <code>createPages</code>'), l('<code>meta</code> (with <code>media</code>), <code>links</code>, <code>htmlAttrs</code>, <code>bodyAttrs</code>, <code>jsonLd</code>. Inline script only in the global head.', '<code>meta</code> (com <code>media</code>), <code>links</code>, <code>htmlAttrs</code>, <code>bodyAttrs</code>, <code>jsonLd</code>. Script inline só no head global.')],
        [l('Endpoints (<code>pages/api/*.ts</code>)', 'Endpoints (<code>pages/api/*.ts</code>)'), l('Routes of <code>createModule()</code>', 'Rotas do <code>createModule()</code>'), l('Declared in code, not by file. <code>staticPaths</code> writes their output in a static build.', 'Declaradas em código, não por arquivo. O <code>staticPaths</code> grava a saída delas no build estático.')],
        [l('Static and SSR (<code>prerender</code>)', 'Estático e SSR (<code>prerender</code>)'), l('<code>prerender</code> per page', '<code>prerender</code> por página'), l('Only <code>access: \'public\'</code> pages can be prerendered.', 'Só páginas <code>access: \'public\'</code> podem ser pré-renderizadas.')],
        [l('Adapters', 'Adapters'), l('<code>target: \'node\'</code> or <code>\'workers\'</code>', '<code>target: \'node\'</code> ou <code>\'workers\'</code>'), l('Static output works on any host and writes <code>_headers</code> and <code>_redirects</code>. There is no dedicated SSR target for Vercel or Netlify.', 'A saída estática funciona em qualquer host e grava <code>_headers</code> e <code>_redirects</code>. Não há alvo de SSR dedicado para Vercel ou Netlify.')],
        [l('<code>src/middleware.ts</code> (<code>defineMiddleware</code>)', '<code>src/middleware.ts</code> (<code>defineMiddleware</code>)'), l('<code>module.use(...)</code> and <code>@tupik/middleware</code>', '<code>module.use(...)</code> e <code>@tupik/middleware</code>'), l('A middleware runs before the handlers of the module it is attached to. Sessions, CSRF, rate limits and CORS are options of <code>@tupik/middleware</code> with safe defaults.', 'Um middleware roda antes dos handlers do módulo em que é anexado. Sessões, CSRF, rate limits e CORS são opções do <code>@tupik/middleware</code> com padrões seguros.')],
        [l('<code>import.meta.env.PUBLIC_*</code>', '<code>import.meta.env.PUBLIC_*</code>'), l('Vite <code>envPrefix</code>; <code>@tupik/env</code> on the server', '<code>envPrefix</code> do Vite; <code>@tupik/env</code> no servidor'), l('Set <code>envPrefix: \'PUBLIC_\'</code> in <code>vite.config.ts</code> to keep the names.', 'Defina <code>envPrefix: \'PUBLIC_\'</code> no <code>vite.config.ts</code> para manter os nomes.')],
      ]),
    ),
    section(
      l('Next.js → Tupik', 'Next.js → Tupik'),
      p(
        'Tupik does not aim at parity with the App Router. The realistic target is the part of a Next.js project that is a site: marketing pages, docs, a blog and server-rendered forms.',
        'O Tupik não busca paridade com o App Router. O alvo realista é a parte de um projeto Next.js que é um site: páginas de marketing, docs, blog e formulários renderizados no servidor.',
      ),
      table(l('Next.js features and their Tupik equivalents', 'Recursos do Next.js e os equivalentes no Tupik'), HEAD, [
        [l('React components', 'Componentes React'), l('Preact, with <code>reactCompat: true</code>', 'Preact, com <code>reactCompat: true</code>'), l('The plugin resolves <code>react</code> and <code>react-dom</code> to <code>preact/compat</code>. Hooks, context and refs work; Server Components do not exist.', 'O plugin resolve <code>react</code> e <code>react-dom</code> para <code>preact/compat</code>. Hooks, contexto e refs funcionam; Server Components não existem.')],
        [l('<code>layout.tsx</code>, <code>not-found.tsx</code>, <code>error.tsx</code>', '<code>layout.tsx</code>, <code>not-found.tsx</code>, <code>error.tsx</code>'), l('<code>_layout.tsx</code>, <code>_404.tsx</code>, <code>_500.tsx</code>', '<code>_layout.tsx</code>, <code>_404.tsx</code>, <code>_500.tsx</code>'), l('Route groups <code>(name)</code> work the same way.', 'Grupos de rota <code>(nome)</code> funcionam do mesmo jeito.')],
        [l('<code>loading.tsx</code>, streaming, Suspense', '<code>loading.tsx</code>, streaming, Suspense'), l('Does not migrate', 'Não migra'), l('A page is rendered whole, after its loader finishes.', 'A página é renderizada inteira, depois que o loader termina.')],
        [l('Data fetching in a Server Component', 'Busca de dados em Server Component'), l('<code>load</code> plus a <code>props</code> schema', '<code>load</code> mais um schema de <code>props</code>'), l('Fields the schema does not declare are dropped, and <code>secret</code> fields never reach the HTML.', 'Campos que o schema não declara são descartados, e campos <code>secret</code> nunca chegam ao HTML.')],
        [l('Server Actions', 'Server Actions'), l('One <code>action</code> per page (form POST)', 'Uma <code>action</code> por página (POST de formulário)'), l('For calls from client code, declare a route and use <code>@tupik/client</code>. There are no named actions.', 'Para chamadas a partir de código do cliente, declare uma rota e use o <code>@tupik/client</code>. Não há ações nomeadas.')],
        [l('Route Handlers (<code>route.ts</code>)', 'Route Handlers (<code>route.ts</code>)'), l('<code>createModule().get/post…</code>', '<code>createModule().get/post…</code>'), l('Full coverage, with <code>access</code>, input schemas and a response schema on every route.', 'Cobertura completa, com <code>access</code>, schemas de entrada e schema de resposta em toda rota.')],
        [l('Metadata API', 'Metadata API'), l('<code>title</code> and <code>head</code>, static or from props', '<code>title</code> e <code>head</code>, estáticos ou a partir das props'), l('No title template and no Open Graph helpers: write the <code>meta</code> tags.', 'Sem template de título e sem helpers de Open Graph: escreva as tags <code>meta</code>.')],
        [l('<code>next/image</code>', '<code>next/image</code>'), l('<code>Image</code> from <code>@tupik/pages/image</code>', '<code>Image</code> do <code>@tupik/pages/image</code>'), l('Needs an image service to resize on request. <code>@tupik/pages/images</code> reads the sizes of local files and writes fixed-width copies at build time.', 'Precisa de um serviço de imagens para redimensionar sob demanda. O <code>@tupik/pages/images</code> lê as dimensões dos arquivos locais e grava cópias de largura fixa no build.')],
        [l('<code>next/font</code>', '<code>next/font</code>'), l('<code>head.links</code> with <code>rel: \'preload\'</code>', '<code>head.links</code> com <code>rel: \'preload\'</code>'), l('Host the font files yourself (a package such as fontsource works).', 'Hospede os arquivos de fonte você mesmo (um pacote como o fontsource funciona).')],
        [l('Middleware', 'Middleware'), l('<code>module.use(...)</code> and <code>@tupik/middleware</code>', '<code>module.use(...)</code> e <code>@tupik/middleware</code>'), l('Runs on Node, Bun and Workers.', 'Roda em Node, Bun e Workers.')],
        [l('SSG and SSR', 'SSG e SSR'), l('<code>prerender</code> per page', '<code>prerender</code> por página'), l('Covered.', 'Coberto.')],
        [l('ISR and the <code>fetch</code> cache', 'ISR e o cache do <code>fetch</code>'), l('<code>cacheControl</code> and <code>edgeCache</code> on routes', '<code>cacheControl</code> e <code>edgeCache</code> nas rotas'), l('Nothing is cached implicitly, and there is no page-level revalidation yet.', 'Nada fica em cache de forma implícita, e ainda não há revalidação por página.')],
        [l('<code>next/link</code>, <code>useRouter</code>', '<code>next/link</code>, <code>useRouter</code>'), l('Plain <code>&lt;a&gt;</code> plus <code>prefetch</code>', '<code>&lt;a&gt;</code> comum mais <code>prefetch</code>'), l('Every navigation is a page load, made fast by speculation rules. There is no client router.', 'Toda navegação é um carregamento de página, acelerado por speculation rules. Não há roteador no cliente.')],
      ]),
    ),
    section(
      l('Migrate gradually', 'Migre aos poucos'),
      p(
        'Do not rewrite the site in one branch. Keep the old build in production, add the Tupik build next to it, and move one family of routes per pull request. Each step is small enough to review and to undo.',
        'Não reescreva o site numa branch só. Mantenha o build antigo em produção, adicione o build do Tupik ao lado e mova uma família de rotas por pull request. Cada passo fica pequeno o bastante para revisar e para desfazer.',
      ),
      list(
        l('<strong>1. Parallel build.</strong> Add <code>vite.tupik.config.ts</code>, <code>src/app.ts</code> and a second build script that writes to its own folder. The old site keeps deploying as before.', '<strong>1. Build paralelo.</strong> Adicione <code>vite.tupik.config.ts</code>, <code>src/app.ts</code> e um segundo script de build que grava na própria pasta. O site antigo continua sendo publicado como antes.'),
        l('<strong>2. Golden list of URLs.</strong> Save the old <code>sitemap.xml</code> (and the HTML of a few pages of each kind) in the repository. A script checks that every URL answers in the new build; it fails in CI until the migration is complete.', '<strong>2. Golden de URLs.</strong> Salve o <code>sitemap.xml</code> antigo (e o HTML de algumas páginas de cada tipo) no repositório. Um script confere que toda URL responde no build novo; ele falha no CI até a migração terminar.'),
        l('<strong>3. Content first.</strong> Point <code>defineCollection</code> at the same Markdown files and reuse the schema. Compare the HTML of the rendered body with the golden copy before touching any page.', '<strong>3. Conteúdo primeiro.</strong> Aponte o <code>defineCollection</code> para os mesmos arquivos Markdown e reaproveite o schema. Compare o HTML do corpo renderizado com a cópia golden antes de mexer em qualquer página.'),
        l('<strong>4. One route family per pull request.</strong> Port the layout, then <code>/posts/[slug]</code>, then the listing, then the static pages. Each pull request moves the golden check closer to green.', '<strong>4. Uma família de rotas por pull request.</strong> Porte o layout, depois <code>/posts/[slug]</code>, depois a listagem, depois as páginas estáticas. Cada pull request deixa a checagem golden mais perto do verde.'),
        l('<strong>5. Keep or redirect every URL.</strong> Match the old trailing slash with <code>trailingSlash</code>, and declare every path that changes on purpose in <code>redirects</code>.', '<strong>5. Mantenha ou redirecione toda URL.</strong> Iguale a barra final antiga com <code>trailingSlash</code>, e declare em <code>redirects</code> todo caminho que mudar de propósito.'),
        l('<strong>6. Switch and delete.</strong> When the golden check passes, deploy the Tupik build, watch the 404s for a few days, then remove the old framework and its dependencies.', '<strong>6. Troque e apague.</strong> Quando a checagem golden passar, publique o build do Tupik, acompanhe os 404 por alguns dias e então remova o framework antigo e as dependências dele.'),
      ),
      code(snippet.goldenSnippet, 'scripts/golden-urls.mjs'),
      p(
        'A server-rendered app can also move behind the old one: in the middleware of the old app, <code>app.matches(request)</code> tells whether Tupik already has the route, and everything else goes on to the old handler.',
        'Um app renderizado no servidor também pode migrar atrás do antigo: no middleware do app antigo, <code>app.matches(request)</code> diz se o Tupik já tem a rota, e todo o resto segue para o handler antigo.',
      ),
      code(snippet.proxySnippet, 'middleware.ts'),
      p(
        'For a new folder next to an Astro project, <code>npx create-tupik my-site --from astro</code> writes the Pages starter and a <code>MIGRATION.md</code> playbook: the tables of this guide as a checklist, with a <code>TODO(migration)</code> item for each piece of work. It does not read the Astro project and converts no file.',
        'Para uma pasta nova ao lado de um projeto Astro, <code>npx create-tupik my-site --from astro</code> grava o starter do Pages e um playbook <code>MIGRATION.md</code>: as tabelas deste guia em forma de checklist, com um item <code>TODO(migration)</code> para cada trabalho. Ele não lê o projeto Astro e não converte arquivo nenhum.',
      ),
    ),
    section(
      l('Content and Markdown', 'Conteúdo e Markdown'),
      p(
        'The collection reads the same files, and the built-in renderer covers what a typical remark pipeline did: GitHub heading ids, smart quotes, glossary links and attributes on external links.',
        'A coleção lê os mesmos arquivos, e o renderizador embutido faz o trabalho de um pipeline remark típico: ids de título do GitHub, aspas tipográficas, links de glossário e atributos em links externos.',
      ),
      code(snippet.collectionSnippet, 'src/content/docs.ts'),
      list(
        l('<code>mapText</code> hands your function only the text outside links, code spans and HTML tags, so a term inside an existing link is never linked twice.', 'O <code>mapText</code> entrega à sua função só o texto fora de links, trechos de código e tags HTML, então um termo dentro de um link existente nunca é ligado duas vezes.'),
        l('The function returns text, not HTML: it may add Markdown such as a link, and anything else is escaped like the rest of the document.', 'A função devolve texto, não HTML: pode acrescentar Markdown, como um link. Tudo o que ela não acrescenta é escapado como o restante do documento.'),
        l('Emphasis pairs across line breaks and around links, as in CommonMark, so text that rendered correctly in Astro keeps its bold and italics.', 'A ênfase funciona entre quebras de linha e em volta de links, como no CommonMark, então o texto que renderizava certo no Astro mantém o negrito e o itálico.'),
      ),
    ),
    section(
      l('Data, MDX, images and locales', 'Dados, MDX, imagens e idiomas'),
      p(
        'The parts of an Astro content site that are not Markdown have a counterpart too: data files with references, MDX pages, the size of local images and one route tree per locale.',
        'As partes de um site de conteúdo em Astro que não são Markdown também têm correspondente: arquivos de dados com referências, páginas MDX, o tamanho das imagens locais e uma árvore de rotas por idioma.',
      ),
      code(snippet.dataSnippet, 'src/content/collections.ts'),
      list(
        l('<code>defineData</code> infers no schema of its own: <code>schema</code> takes any Standard Schema (the builders or Zod), and without one <code>data</code> is <code>unknown</code>.', 'O <code>defineData</code> não infere schema por conta própria: <code>schema</code> aceita qualquer Standard Schema (os builders ou Zod), e sem ele <code>data</code> é <code>unknown</code>.'),
        l('<code>defineCollectionAsync</code> returns a promise of the same collection. Await it once where it is declared, and pages and the static build read finished entries.', 'O <code>defineCollectionAsync</code> devolve uma promise da mesma coleção. Aguarde uma vez onde ela é declarada, e as páginas e o build estático leem entradas prontas.'),
        l('An MDX entry has <code>Content</code>, a component. It is not JSON, so send the slug in the props and read <code>docs.get(slug)?.Content</code> inside the page component.', 'Uma entrada MDX tem <code>Content</code>, um componente. Ele não é JSON, então passe o slug nas props e leia <code>docs.get(slug)?.Content</code> dentro do componente da página.'),
        l('<code>sharp</code> runs only in the build: the app imports the sizes as JSON from <code>virtual:tupik-pages/images</code>.', 'O <code>sharp</code> roda só no build: o app importa as dimensões como JSON de <code>virtual:tupik-pages/images</code>.'),
      ),
      code(snippet.i18nSnippet, 'src/app.ts'),
      list(
        l('Page files stay where they are; a folder named as a locale or a <code>[locale]</code> parameter is refused at startup.', 'Os arquivos de página ficam onde estão; uma pasta com nome de idioma ou um parâmetro <code>[locale]</code> é recusado na inicialização.'),
        l('A page with parameters gets no automatic <code>hreflang</code>, because a slug may not exist in every locale: declare <code>alternates</code> in its <code>head</code> with <code>localePath</code>.', 'Uma página com parâmetros não ganha <code>hreflang</code> automático, porque um slug pode não existir em todo idioma: declare <code>alternates</code> no <code>head</code> dela com <code>localePath</code>.'),
        l('Collections do not know about locales: keep one per locale, or a <code>lang</code> field, and choose the entries in the loader.', 'As coleções não conhecem idiomas: mantenha uma por idioma, ou um campo <code>lang</code>, e escolha as entradas no loader.'),
      ),
    ),
    section(
      l('Head, sitemap and feed', 'Head, sitemap e feed'),
      p(
        'What used to need a custom document, a sitemap integration and an RSS package is configuration of <code>createPages</code> and one route.',
        'O que antes pedia um documento personalizado, uma integração de sitemap e um pacote de RSS é configuração do <code>createPages</code> e uma rota.',
      ),
      code(snippet.siteSnippet, 'src/app.ts'),
    ),
    section(
      l('React components', 'Componentes React'),
      code(snippet.reactCompatSnippet, 'vite.config.ts'),
      list(
        l('It is <code>preact/compat</code>, not React: hooks, context, refs, portals, <code>forwardRef</code> and <code>memo</code> work.', 'É <code>preact/compat</code>, não React: hooks, contexto, refs, portais, <code>forwardRef</code> e <code>memo</code> funcionam.'),
        l('Libraries that need React Server Components, streaming, Suspense for data or the Next.js runtime (<code>next/*</code>) do not run.', 'Bibliotecas que precisam de React Server Components, streaming, Suspense para dados ou do runtime do Next.js (<code>next/*</code>) não rodam.'),
        l('A component with state or events still has to be an <code>island()</code>, with JSON props.', 'Um componente com estado ou eventos ainda precisa ser uma <code>island()</code>, com props em JSON.'),
        l('Test each library: one that reads React internals may fail.', 'Teste cada biblioteca: uma que lê internals do React pode falhar.'),
      ),
    ),
    section(
      l('What does not migrate', 'O que não migra'),
      list(
        l('<strong>React Server Components, Suspense and streaming.</strong> The model is loader, cut by schema, one render.', '<strong>React Server Components, Suspense e streaming.</strong> O modelo é um loader cujo dado é cortado pelo schema, seguido de um único render.'),
        l('<strong>A client-side router.</strong> Native view transitions and speculation rules cover the case without JavaScript.', '<strong>Roteador no cliente.</strong> View transitions nativas e speculation rules cobrem o caso sem JavaScript.'),
        l('<strong>Islands in Vue, Svelte or Solid.</strong> Rewrite them in Preact or keep them where they are.', '<strong>Ilhas em Vue, Svelte ou Solid.</strong> Reescreva em Preact ou mantenha onde estão.'),
        l('<strong><code>.astro</code> files as they are.</strong> There is no compiler: each one becomes a TSX component by hand, usually a short job.', '<strong>Arquivos <code>.astro</code> como estão.</strong> Não há compilador: cada um vira um componente TSX à mão, em geral um trabalho curto.'),
        l('<strong>The implicit <code>fetch</code> cache of Next.js.</strong> Declare caching on the route instead.', '<strong>O cache implícito do <code>fetch</code> do Next.js.</strong> Declare o cache na rota.'),
      ),
      p(
        'CSS frameworks, fonts, search and Open Graph images are not part of the framework either, and they do not need to be: Tailwind, fontsource, Pagefind and satori work as in any Vite project.',
        'Frameworks de CSS, fontes, busca e imagens Open Graph também não fazem parte do framework, e não precisam: Tailwind, fontsource, Pagefind e satori funcionam como em qualquer projeto Vite.',
      ),
    ),
  ],
};

export const migrationGuides: readonly ContentGuide[] = [migration];
