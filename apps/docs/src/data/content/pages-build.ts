import { l } from '../i18n';
import { code, list, p, section, table, type GuideSection } from '../guide-blocks';
import * as snippet from './pages-snippets';

/** Build estático, cabeçalhos, deploy e estabilidade do @tupik/pages, espelho do README. */

export const pagesBuildSections: readonly GuideSection[] = [
  section(
    l('Static pages and the dev panel', 'Páginas estáticas e o painel do dev'),
    code(snippet.prerenderSnippet, 'src/pages/blog/[slug].tsx'),
    p(
      'After <code>vite build</code>, each page with <code>prerender</code> is rendered to <code>dist/client/&lt;path&gt;/index.html</code>, served by <code>withStatic</code> or Workers Assets before the app. Only public pages can be prerendered, because a static file has no access check.',
      'Depois do <code>vite build</code>, cada página com <code>prerender</code> vira <code>dist/client/&lt;caminho&gt;/index.html</code>, servido pelo <code>withStatic</code> ou pelo Workers Assets antes do app. Só páginas públicas podem ser estáticas, porque um arquivo estático não tem checagem de acesso.',
    ),
    p(
      'With <code>dev: true</code> (or <code>overlay: true</code>), every page shows a small panel: its access rule, who may post its form, the props it received with their data class and the fields the cut removed.',
      'Com <code>dev: true</code> (ou <code>overlay: true</code>), cada página mostra um painel pequeno: a regra de acesso, quem pode enviar o formulário, as props recebidas com a classe de cada dado e os campos que o schema removeu.',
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
      l('A path with an extension is written as bytes at the same path, with any content type.', 'Um caminho com extensão é gravado em bytes no mesmo caminho, com qualquer tipo de conteúdo.'),
      l(
        'A path without an extension still needs a 200 HTML answer and becomes <code>&lt;path&gt;/index.html</code>.',
        'Um caminho sem extensão ainda precisa de uma resposta 200 HTML e vira <code>&lt;path&gt;/index.html</code>.',
      ),
      l(
        'With a <code>_404</code> page, the build also writes <code>404.html</code> by requesting an unknown path and accepting only a 404 HTML answer.',
        'Com uma página <code>_404</code>, o build também grava <code>404.html</code>: ele pede um caminho desconhecido e só aceita uma resposta 404 em HTML.',
      ),
      l(
        '<code>StaticFile</code> has <code>path</code>, <code>file</code>, <code>body</code> and <code>contentType</code>; <code>body</code> is a string for HTML and bytes for other files.',
        '<code>StaticFile</code> tem <code>path</code>, <code>file</code>, <code>body</code> e <code>contentType</code>; <code>body</code> é string para HTML e bytes para os demais arquivos.',
      ),
    ),
    p(
      '<code>htmlFiles: \'file\'</code> writes <code>/about</code> to <code>about.html</code> instead of <code>about/index.html</code> (the default <code>\'directory\'</code>). It needs <code>trailingSlash: \'never\'</code>, and <code>withStatic</code> serves either layout. Two pages that would write the same file fail the build with both paths named.',
      '<code>htmlFiles: \'file\'</code> grava <code>/about</code> em <code>about.html</code> no lugar de <code>about/index.html</code> (o padrão <code>\'directory\'</code>). Exige <code>trailingSlash: \'never\'</code>, e o <code>withStatic</code> serve os dois formatos. Se duas páginas gravarem o mesmo arquivo, o build falha e o erro mostra os dois caminhos.',
    ),
  ),
  section(
    l('Redirects and sitemap', 'Redirecionamentos e sitemap'),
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
    l('robots.txt and JSON-LD', 'robots.txt e JSON-LD'),
    code(
      `import { AI_CRAWLERS, createPages, jsonLdGraph } from '@tupik/pages';

createPages({
  pages,
  sitemap: { origin: 'https://tupik.org' },
  robots: {
    rules: [
      { userAgent: '*', allow: '/', disallow: '/admin/' },
      { userAgent: AI_CRAWLERS.training, disallow: '/' }, // «optional|opcional»
    ],
  },
  head: {
    jsonLd: jsonLdGraph([
      { '@id': 'https://tupik.org/#site', '@type': 'WebSite', name: 'Tupik', publisher: { '@id': 'https://tupik.org/#org' } },
      { '@id': 'https://tupik.org/#org', '@type': 'Organization', name: 'Tupik' },
    ]),
  },
});`,
      'src/app.ts',
    ),
    list(
      l(
        '<code>robots</code> (0.13.0) writes <code>robots.txt</code> in the static build: one group per rule, then the <code>Sitemap</code> line of <code>robots.origin</code>, or of <code>sitemap.origin</code>. <code>robots: {}</code> allows every crawler; without the option there is no file.',
        '<code>robots</code> (0.13.0) grava <code>robots.txt</code> no build estático: um grupo por regra e depois a linha <code>Sitemap</code> de <code>robots.origin</code>, ou de <code>sitemap.origin</code>. <code>robots: {}</code> libera todos os crawlers; sem a opção não há arquivo.',
      ),
      l(
        'A crawler obeys only the group that names it, so repeat there the paths of the <code>*</code> rule it must also stay out of. An invalid token, path or origin, or a crawler listed twice, throws at startup.',
        'Um crawler obedece só ao grupo que o nomeia, então repita nele os caminhos da regra <code>*</code> que ele também deve evitar. Token, caminho ou origem inválidos, ou um crawler listado duas vezes, lançam um erro na inicialização.',
      ),
      l(
        '<code>AI_CRAWLERS.training</code> and <code>AI_CRAWLERS.search</code> list known tokens: crawlers that collect pages to train models, and those that index them for answers with links. No rule uses them unless you write it.',
        '<code>AI_CRAWLERS.training</code> e <code>AI_CRAWLERS.search</code> listam tokens conhecidos: crawlers que coletam páginas para treinar modelos e os que indexam para respostas com links. Nenhuma regra os usa se você não escrever.',
      ),
      l(
        '<code>robotsFile(origin, options)</code> returns the same file, for an app that answers <code>/robots.txt</code> from a route. The file is a request to crawlers, not an access rule.',
        '<code>robotsFile(origin, options)</code> devolve o mesmo arquivo, para o app que responde <code>/robots.txt</code> por uma rota. O arquivo é um pedido aos crawlers, não uma regra de acesso.',
      ),
      l(
        '<code>jsonLdGraph(nodes)</code> (0.13.0) puts several schema.org nodes in one <code>@graph</code>. Each needs an <code>@id</code>, and a repeated one throws.',
        '<code>jsonLdGraph(nodes)</code> (0.13.0) reúne vários nós do schema.org num só <code>@graph</code>. Cada um precisa de <code>@id</code>, e um repetido lança um erro.',
      ),
    ),
  ),
  section(
    l('Third-party scripts with consent', 'Scripts de terceiros com consentimento'),
    p(
      'Analytics, chat and video tags can store cookies, and privacy rules ask for consent before they run. <code>consentScript</code> (0.14.0) writes such a tag inert, and <code>consentGate</code> (0.14.0) loads it only after the visitor grants its category:',
      'Tags de analytics, chat e vídeo podem gravar cookies, e regras de privacidade exigem consentimento antes de elas executarem. <code>consentScript</code> (0.14.0) escreve a tag inerte, e <code>consentGate</code> (0.14.0) só a carrega depois que o visitante autoriza a categoria:',
    ),
    code(
      `import { consentGate, consentScript, createPages, defaultDocument } from '@tupik/pages';

const thirdParty =
  consentScript({ src: 'https://stats.example.com/tag.js', category: 'analytics', async: true }) +
  consentScript({ src: 'https://chat.example.com/widget.js', category: 'support' }) +
  consentGate();

createPages({
  pages,
  document: (parts) => defaultDocument({ ...parts, head: parts.head + thirdParty }),
});`,
      'src/app.ts',
    ),
    p(
      'The banner is yours. With the modal of <code>@tupik/ui</code>, <code>data-open="consent"</code> opens the dialog and buttons with <code>data-close="all"</code> and <code>data-close="none"</code> close it with that <code>returnValue</code>:',
      'O banner é seu. Com o modal do <code>@tupik/ui</code>, <code>data-open="consent"</code> abre o diálogo e botões com <code>data-close="all"</code> e <code>data-close="none"</code> o fecham com esse <code>returnValue</code>:',
    ),
    code(
      `import { readConsent, writeConsent } from '@tupik/pages/client';

const dialog = document.querySelector<HTMLDialogElement>('#consent');
dialog?.addEventListener('close', () => {
  const choice = dialog.returnValue;
  dialog.returnValue = '';
  if (choice !== 'all' && choice !== 'none') return; // «Esc or the backdrop: still no choice|Esc ou o fundo: ainda sem escolha»
  writeConsent(choice);
  document.dispatchEvent(new CustomEvent('tk:consent', { detail: { categories: 'all', granted: choice === 'all' } }));
  if (choice === 'none' && document.querySelector('script[data-consent-loaded]')) location.reload(); // «stops what already ran|para o que já executou»
});
if (dialog && readConsent() === null) dialog.showModal();`,
      'src/client.ts',
    ),
    list(
      l(
        'Nothing loads by default. The gate reads the <code>localStorage</code> key <code>tupik-consent</code>: <code>all</code>, <code>none</code> or a JSON object with a boolean per category. With no choice, an invalid one, a blocked storage or no JavaScript, no tag runs.',
        'Nada carrega por padrão. O gate lê a chave <code>tupik-consent</code> do <code>localStorage</code>: <code>all</code>, <code>none</code> ou um objeto JSON com um booleano por categoria. Sem escolha, com uma escolha inválida, com o armazenamento bloqueado ou sem JavaScript, nenhuma tag executa.',
      ),
      l(
        '<code>writeConsent(choice)</code> stores only what the gate accepts and throws a <code>TypeError</code> for the rest; <code>readConsent()</code> returns the choice or <code>null</code>.',
        '<code>writeConsent(choice)</code> grava só o que o gate aceita e lança um <code>TypeError</code> para o resto; <code>readConsent()</code> devolve a escolha ou <code>null</code>.',
      ),
      l(
        'The event <code>tk:consent</code>, on <code>document</code>, takes <code>{ categories, granted }</code>, with a list of categories or <code>\'all\'</code>. A granted one loads the pending tags once, in document order except those with <code>async</code>. It stores nothing: call <code>writeConsent</code> first.',
        'O evento <code>tk:consent</code>, no <code>document</code>, recebe <code>{ categories, granted }</code>, com uma lista de categorias ou <code>\'all\'</code>. Ao conceder, ele carrega as tags pendentes uma vez, na ordem do documento, menos as que têm <code>async</code>. Ele não grava nada: chame <code>writeConsent</code> antes.',
      ),
      l(
        'The scripts never block the parser, so <code>defer</code> changes nothing, and a script that calls <code>document.write</code> does not work with <code>consentScript</code>.',
        'Os scripts nunca bloqueiam o parser: por isso <code>defer</code> não muda nada, e um script que chama <code>document.write</code> não funciona com <code>consentScript</code>.',
      ),
      l(
        'Revoking does not unload a script that already ran, nor delete its cookies. For a strict revocation, store the choice and reload the page.',
        'Revogar não descarrega um script que já executou nem apaga os cookies dele. Para uma revogação estrita, grave a escolha e recarregue a página.',
      ),
      l(
        'The gate is inline: a strict Content-Security-Policy needs its hash or a nonce in <code>script-src</code>, besides the origins of the scripts. Its text is the same on every call of one version.',
        'O gate é inline: uma Content-Security-Policy estrita precisa do hash dele ou de um nonce no <code>script-src</code>, além das origens dos scripts. O texto é o mesmo em toda chamada de uma versão.',
      ),
      l(
        'Tags added to the page later load only on the next <code>tk:consent</code> that grants their category.',
        'Tags inseridas depois na página só carregam no próximo <code>tk:consent</code> que conceder a categoria delas.',
      ),
    ),
  ),
  section(
    l('Security headers', 'Cabeçalhos de segurança'),
    code(snippet.headersSnippet, 'src/app.ts'),
    list(
      l(
        'The app adds the headers to every response it renders: pages, error pages, form posts, redirects and the speculation rules file. A header a page sets itself is kept.',
        'O app inclui os cabeçalhos em toda resposta que renderiza: páginas, páginas de erro, envios de formulário, redirecionamentos e o arquivo de speculation rules. Um cabeçalho que a página define por conta própria é mantido.',
      ),
      l(
        'The static build writes <code>_headers</code> in <code>dist/client</code> with one <code>/*</code> block, read by Cloudflare Pages, Workers Assets and Netlify. It replaces a <code>_headers</code> copied from <code>public/</code>.',
        'O build estático grava <code>_headers</code> em <code>dist/client</code> com um bloco <code>/*</code>, lido pelo Cloudflare Pages, Workers Assets e Netlify. Ele substitui um <code>_headers</code> copiado de <code>public/</code>.',
      ),
      l(
        'Names must be HTTP tokens and values may not contain line breaks: <code>createPages</code> throws, so a value cannot inject a header.',
        'Os nomes precisam ser tokens HTTP e os valores não podem ter quebra de linha: o <code>createPages</code> lança um erro, então um valor não injeta cabeçalho.',
      ),
    ),
  ),
  section(
    l('Vite plugin', 'Plugin do Vite'),
    table(
      l('tupikPages options', 'opções do tupikPages'),
      [l('Option', 'Opção'), l('Since', 'Desde'), l('Default', 'Padrão'), l('Effect', 'Efeito')],
      [
        ['<code>server</code>', '—', '<code>src/server.ts</code>', l('Server entry, which default-exports <code>{ fetch }</code>.', 'Entrada do servidor, que exporta <code>{ fetch }</code> por padrão.')],
        ['<code>client</code>', '—', '<code>src/client.ts</code>', l('Client entry that hydrates the islands.', 'Entrada do cliente que hidrata as ilhas.')],
        ['<code>outDir</code>', '—', '<code>dist</code>', l('Client in <code>dist/client</code>, server in <code>dist/server/server.mjs</code>.', 'Cliente em <code>dist/client</code>, servidor em <code>dist/server/server.mjs</code>.')],
        ['<code>target</code>', '—', '<code>node</code>', l('<code>node</code> or <code>workers</code> for the server build, or <code>static</code> (0.6.0) for a site with no server: the build fails listing the pages without <code>prerender</code>, and <code>dist/client</code> is the whole site.', '<code>node</code> ou <code>workers</code> no build do servidor, ou <code>static</code> (0.6.0) para um site sem servidor: o build falha listando as páginas sem <code>prerender</code>, e <code>dist/client</code> é o site inteiro.')],
        ['<code>prerender</code>', '—', l('on, except for <code>workers</code> (0.6.0; before, on for <code>node</code> only)', 'ligado, menos no <code>workers</code> (0.6.0; antes, só no <code>node</code>)'), l('Write <code>prerender</code> pages, <code>staticPaths</code> files and <code>404.html</code> after the build.', 'Grava páginas com <code>prerender</code>, arquivos de <code>staticPaths</code> e <code>404.html</code> depois do build.')],
        ['<code>prerenderConcurrency</code>', '0.5.0', '<code>1</code>', l('How many pages the prerender renders at once; each file is written as soon as it is rendered.', 'Quantas páginas o prerender renderiza ao mesmo tempo; cada arquivo é gravado assim que fica pronto.')],
        ['<code>renderMemo</code>', '0.5.0', '<code>true</code>', l('In dev, keep the HTML of every content file that did not change, so editing one file does not render the whole collection. Never used by a build.', 'No dev, guarda o HTML de cada arquivo de conteúdo que não mudou, para que editar um arquivo não renderize a coleção inteira. Um build nunca usa.')],
        ['<code>reactCompat</code>', '0.5.0', '<code>false</code>', l('Resolve <code>react</code>, <code>react-dom</code> and the React JSX runtimes to <code>preact/compat</code>.', 'Resolve <code>react</code>, <code>react-dom</code> e os runtimes JSX do React para <code>preact/compat</code>.')],
        ['<code>routeTypes</code>', '0.5.0', '<code>false</code>', l('Write <code>src/tupik-routes.d.ts</code> with the routes of the page files, so <code>href</code> only takes a route that exists.', 'Grava <code>src/tupik-routes.d.ts</code> com as rotas dos arquivos de página, para o <code>href</code> só aceitar uma rota que existe.')],
        ['<code>audit</code>', '0.6.0', '—', l('Every build that prerenders writes the audit manifest <code>dist/tupik-pages.json</code>; <code>{ failOnClassifiedIslandProps: true }</code> fails when a <code>pii</code> or <code>health</code> field reaches an island.', 'Todo build que pré-renderiza grava o manifesto de auditoria <code>dist/tupik-pages.json</code>; <code>{ failOnClassifiedIslandProps: true }</code> falha quando um campo <code>pii</code> ou <code>health</code> chega a uma ilha.')],
        ['<code>budgets</code>', '0.6.0', l('no limit', 'sem limite'), l('<code>{ html, css, js }</code> in bytes: fail the build when a prerendered page is over a budget. The bytes of every route are printed either way; what islands load later with <code>import()</code> has its own column (0.18.0) and no budget.', '<code>{ html, css, js }</code> em bytes: falha o build quando uma página pré-renderizada passa de um limite. Os bytes de cada rota são sempre impressos; o que as ilhas carregam depois com <code>import()</code> tem coluna própria (0.18.0) e fica fora dos limites.')],
        ['<code>checkLinks</code>', '0.7.0', '<code>false</code>', l('Fail the build, before any page is written, when an internal link or anchor of a prerendered page has no target.', 'Falha o build, antes de gravar qualquer página, quando um link interno ou âncora de uma página pré-renderizada não tem destino.')],
        ['<code>seo</code>', '0.13.0', '<code>false</code>', l('Audit the prerendered pages and print the findings; <code>{ failOn: \'error\' }</code> or <code>\'warning\'</code> fails the build before any page is written.', 'Audita as páginas pré-renderizadas e imprime os achados; <code>{ failOn: \'error\' }</code> ou <code>\'warning\'</code> falha o build antes de gravar qualquer página.')],
        ['<code>llms</code>', '0.7.0', '<code>false</code>', l('With <code>llms: true</code> on a collection, write <code>llms.txt</code>, <code>llms-full.txt</code> and one Markdown file per entry after the prerender.', 'Com <code>llms: true</code> numa coleção, grava <code>llms.txt</code>, <code>llms-full.txt</code> e um arquivo Markdown por entrada depois do prerender.')],
        ['<code>preloadIslands</code>', '0.7.0', '<code>false</code>', l('Write a <code>&lt;link rel="modulepreload"&gt;</code> into each prerendered page for the chunks of its islands.', 'Grava um <code>&lt;link rel="modulepreload"&gt;</code> em cada página pré-renderizada para os chunks das ilhas dela.')],
        ['<code>incremental</code>', '0.10.0', '<code>false</code>', l('Reuse the prerendered pages of the last build whose <code>prerenderKey</code> did not change; <code>true</code> or the path of the cache folder.', 'Reaproveita as páginas pré-renderizadas do último build cujo <code>prerenderKey</code> não mudou; <code>true</code> ou o caminho da pasta de cache.')],
        ['<code>sourcemap</code>', '0.18.0', l('not set', 'não definido'), l('Source maps of the client build: <code>true</code>, or <code>\'hidden\'</code> to write the <code>.map</code> files without the <code>sourceMappingURL</code> comment, for an error collector. A map contains the source code: delete the files from <code>dist/client</code> before the deploy unless it may be public.', 'Mapas de fontes do build do cliente: <code>true</code>, ou <code>\'hidden\'</code> para gravar os arquivos <code>.map</code> sem o comentário <code>sourceMappingURL</code>, para um coletor de erros. Um mapa contém o código-fonte: apague os arquivos de <code>dist/client</code> antes do deploy, a menos que ele possa ser público.')],
        ['<code>timings</code>', '0.12.0', '<code>false</code>', l('Print one line after the build with the time of each phase: <code>client</code>, <code>server</code> and the steps of <code>prerender</code>.', 'Imprime uma linha após o build com o tempo de cada fase: <code>client</code>, <code>server</code> e as etapas do <code>prerender</code>.')],
      ],
    ),
    p(
      '<em>Since</em> is the <code>@tupik/pages</code> version that added the option, from the package changelog; a dash marks an option no changelog entry introduces.',
      '<em>Desde</em> é a versão do <code>@tupik/pages</code> que trouxe a opção, segundo o changelog do pacote; um traço marca uma opção que nenhuma entrada do changelog introduz.',
    ),
    p(
      'In dev, <code>vite</code> answers every page through the server entry. <code>vite build</code> builds the client first, then the server, which reads the asset URLs from the client manifest through <code>virtual:tupik-pages/assets</code>.',
      'No dev, o <code>vite</code> responde cada página pela entrada do servidor. O <code>vite build</code> gera primeiro o cliente e depois o servidor, que lê as URLs dos assets do manifesto do cliente por <code>virtual:tupik-pages/assets</code>.',
    ),
  ),
  section(
    l('SEO audit', 'Auditoria de SEO'),
    p(
      'Off by default. <code>tupikPages({ seo: true })</code> (0.13.0) reads the prerendered HTML and prints what it finds; only <code>failOn</code> makes a finding fail the build:',
      'Desligada por padrão. <code>tupikPages({ seo: true })</code> (0.13.0) lê o HTML pré-renderizado e imprime o que encontra; só <code>failOn</code> faz um achado falhar o build:',
    ),
    code(
      `tupikPages({
  seo: {
    failOn: 'error', // «or 'warning', for any finding|ou 'warning', para qualquer achado»
    rules: { placeholder: 'off', 'heading-order': 'error' },
    exclude: (path) => path.startsWith('/embed/'),
  },
});`,
      'vite.config.ts',
    ),
    table(
      l('SEO audit rules', 'regras da auditoria de SEO'),
      [l('Rule', 'Regra'), l('Severity', 'Severidade'), l('A page passes when', 'A página passa quando')],
      [
        ['<code>title</code>', l('error', 'erro'), l('It has one <code>&lt;title&gt;</code>, not empty.', 'Tem um <code>&lt;title&gt;</code>, não vazio.')],
        ['<code>description</code>', l('error', 'erro'), l('It has one meta description, not empty.', 'Tem uma meta description, não vazia.')],
        ['<code>lang</code>', l('error', 'erro'), l('<code>&lt;html lang&gt;</code> is a language tag such as <code>pt-BR</code>.', '<code>&lt;html lang&gt;</code> é uma tag de idioma, como <code>pt-BR</code>.')],
        ['<code>h1</code>', l('error', 'erro'), l('It has exactly one <code>&lt;h1&gt;</code>.', 'Tem exatamente um <code>&lt;h1&gt;</code>.')],
        ['<code>heading-order</code>', l('warning', 'aviso'), l('No heading skips a level below the one before it.', 'Nenhum título pula um nível abaixo do anterior.')],
        ['<code>img-alt</code>', l('error', 'erro'), l('Every image has <code>alt</code>; empty is right for a decorative one.', 'Toda imagem tem <code>alt</code>; vazio é o certo para uma decorativa.')],
        ['<code>canonical</code>', l('error', 'erro'), l('If declared: one valid address, the same as <code>og:url</code>.', 'Se declarado: um endereço válido, igual ao <code>og:url</code>.')],
        ['<code>open-graph</code>', l('warning', 'aviso'), l('With any <code>og:</code> tag, it has title, description and image, the image as an absolute URL.', 'Com qualquer tag <code>og:</code>, tem título, descrição e imagem, a imagem como URL absoluta.')],
        ['<code>json-ld</code>', l('error', 'erro'), l('Each block parses and has <code>@context</code>, and no <code>@id</code> repeats inside a <code>@graph</code>.', 'Cada bloco é JSON válido e tem <code>@context</code>, e nenhum <code>@id</code> se repete dentro de um <code>@graph</code>.')],
        ['<code>links</code>', l('error', 'erro'), l('Every internal link has a target, by the rules of <code>checkLinks</code>.', 'Todo link interno tem destino, pelas regras do <code>checkLinks</code>.')],
        ['<code>placeholder</code>', l('warning', 'aviso'), l('No draft text such as "lorem ipsum", <code>[object Object]</code> or a title that is only <code>TODO</code>; code samples do not count.', 'Sem texto de rascunho, como "lorem ipsum", <code>[object Object]</code> ou um título que é só <code>TODO</code>; amostras de código não contam.')],
      ],
    ),
    list(
      l(
        'A page with <code>noindex</code>, and <code>404.html</code>, skip <code>description</code>, <code>canonical</code> and <code>open-graph</code>.',
        'Uma página com <code>noindex</code>, e a <code>404.html</code>, não passam por <code>description</code>, <code>canonical</code> e <code>open-graph</code>.',
      ),
      l(
        'The audit reads markup only: no network and no score. It does not judge the text, compare pages with each other, or see a page rendered per request.',
        'A auditoria lê só a marcação: sem rede e sem nota. Ela não julga o texto, não compara páginas entre si e não vê uma página renderizada por requisição.',
      ),
      l(
        '<code>auditSeo(files, options)</code> from <code>@tupik/pages</code> runs the same rules over the files of <code>renderStatic</code> and returns <code>{ path, rule, severity, message }</code> for each finding.',
        '<code>auditSeo(files, options)</code>, do <code>@tupik/pages</code>, roda as mesmas regras sobre os arquivos do <code>renderStatic</code> e devolve <code>{ path, rule, severity, message }</code> para cada achado.',
      ),
    ),
  ),
  section(
    l('Route report', 'Relatório de rotas'),
    p(
      'Every build that prerenders writes <code>dist/tupik-pages.json</code>, next to <code>client</code> and <code>server</code>: it describes the site and is not served. One entry per page route says who may open it, how it is served and what the build measured:',
      'Todo build que pré-renderiza grava <code>dist/tupik-pages.json</code>, ao lado de <code>client</code> e <code>server</code>: ele descreve o site e não é servido. Uma entrada por rota de página diz quem pode abrir, como ela é servida e o que o build mediu:',
    ),
    code(
      `{
  "path": "/blog/:slug",
  "file": "/pages/blog/[slug].tsx",
  "access": "public",
  "methods": ["GET"],
  "classes": {},
  "forms": [],
  "cache": { "maxAge": 300, "staleWhileRevalidate": 86400 },
  "mode": "static",
  "prerendered": 42,
  "islands": [{ "name": "Counter", "classified": [] }],
  "bytes": { "html": 18230, "css": 9120, "js": 20480 }
}`,
      'dist/tupik-pages.json',
    ),
    list(
      l(
        '<code>mode</code> is <code>static</code> for a page that declares <code>prerender</code> and <code>dynamic</code> for a page rendered per request; <code>prerendered</code> counts the pages of the route the build wrote.',
        '<code>mode</code> é <code>static</code> para a página que declara <code>prerender</code> e <code>dynamic</code> para a renderizada por requisição; <code>prerendered</code> conta as páginas da rota que o build gravou.',
      ),
      l(
        '<code>cache</code> is the page <code>cache</code> in seconds, listed only when the page sends it: a page that is not <code>access: \'public\'</code> sends no <code>Cache-Control</code> and has no <code>cache</code> key.',
        '<code>cache</code> é a duração do <code>cache</code> da página, em segundos, e aparece só quando a página a envia: a página que não é <code>access: \'public\'</code> não envia <code>Cache-Control</code> e fica sem a chave <code>cache</code>.',
      ),
      l(
        '<code>bytes</code> is the weight on disk, not compressed: for each of <code>html</code>, <code>css</code> and <code>js</code>, the largest page of the route, the same numbers as the table the build prints and <code>budgets</code> checks.',
        '<code>bytes</code> é o peso em disco, sem compressão: para cada um de <code>html</code>, <code>css</code> e <code>js</code>, a maior página da rota, os mesmos números da tabela que o build imprime e que <code>budgets</code> confere.',
      ),
      l(
        'A route the build did not render has no <code>islands</code> and no <code>bytes</code>: what was not measured is left out, never written as zero.',
        'A rota que o build não renderizou fica sem <code>islands</code> e sem <code>bytes</code>: o que não foi medido fica de fora, nunca vira zero.',
      ),
      l(
        'The file has no dates and a stable order. Commit it or compare it in CI: the diff of two builds shows a route that changed its access rule, stopped being static, lost its cache or grew.',
        'O arquivo não tem datas e tem ordem estável. Faça commit dele ou compare no CI: o diff de dois builds mostra a rota que mudou de regra de acesso, deixou de ser estática, perdeu o cache ou cresceu.',
      ),
      l(
        '<code>version</code> stays <code>1</code> while fields are only added (<code>mode</code>, <code>cache</code> and <code>bytes</code> came in 0.10.0), so a reader must accept keys it does not know.',
        '<code>version</code> continua <code>1</code> enquanto os campos só são acrescentados (<code>mode</code>, <code>cache</code> e <code>bytes</code> vieram na 0.10.0), então quem lê precisa aceitar chaves que não conhece.',
      ),
    ),
  ),
  section(
    l('Incremental builds', 'Build incremental'),
    p(
      'Off by default: every build renders every page. With <code>tupikPages({ incremental: true })</code> the build keeps the pages of the last one and reuses those that declare a key that did not change, without running their loader:',
      'Desligado por padrão: todo build renderiza todas as páginas. Com <code>tupikPages({ incremental: true })</code> o build guarda as páginas do build anterior e reaproveita as que declaram uma chave que não mudou, sem rodar o loader delas:',
    ),
    code(
      `export default definePage({
  access: 'public',
  prerender: () => cms.listSlugs().then((slugs) => slugs.map((slug) => ({ slug }))),
  // «Changes whenever what this page shows changes: a revision, an updatedAt, a content hash.|Muda sempre que o que a página mostra muda: uma revisão, um updatedAt, um hash do conteúdo.»
  prerenderKey: ({ slug }) => cms.revisionOf(slug),
  props: Post,
  load: (ctx) => cms.post(ctx.params.slug),
  component: PostPage,
});`,
      'src/pages/blog/[slug].tsx',
    ),
    p(
      'A page is reused only when all three hold, and renders otherwise:',
      'A página só é reaproveitada quando as três condições valem; senão, ela renderiza:',
    ),
    list(
      l(
        'It declares <code>prerenderKey</code> (a string, or a function of the parameter set) and the key is the one of the last build. A page without a key always renders; a path is never reused for its address alone.',
        'Ela declara <code>prerenderKey</code> (uma string, ou uma função do conjunto de parâmetros) e a chave é a do último build. Uma página sem chave é sempre renderizada; um caminho nunca é reaproveitado só pelo endereço.',
      ),
      l(
        'The fingerprint of the build is the same: every file of the server bundle, the client manifest, the lock file, the version of <code>@tupik/pages</code>, the Node.js version and the base path.',
        'A impressão digital do build é a mesma: todos os arquivos do bundle do servidor, o manifesto do cliente, o lock file, a versão do <code>@tupik/pages</code>, a versão do Node.js e o caminho base.',
      ),
      l(
        'The stored page is intact: its hash matches the one written with it.',
        'A página guardada está intacta: o hash dela confere com o que foi gravado junto.',
      ),
    ),
    p(
      'So a change to a page, a layout, a component, an option of <code>createPages</code>, the Markdown options of a collection or any content the bundle imports renders every page: content loaded with <code>import.meta.glob</code> is part of the bundle. The key decides page by page only for data read from outside the bundle, such as a file the loader reads, a CMS or a database.',
      'Então mudar uma página, um layout, um componente, uma opção do <code>createPages</code>, as opções de Markdown de uma coleção ou qualquer conteúdo que o bundle importa renderiza todas as páginas: conteúdo carregado com <code>import.meta.glob</code> faz parte do bundle. A chave decide página a página só para dado lido de fora do bundle, como um arquivo que o loader lê, um CMS ou um banco.',
    ),
    list(
      l(
        'The key is all the build compares for that data: a page whose data changed under the same key keeps its old HTML. It must stand for everything the page shows, including lists of other entries and anything read from <code>process.env</code> or the clock. The environment is not in the fingerprint: use one cache folder per environment.',
        'A chave é tudo o que o build compara para esse dado: a página cujo dado mudou sob a mesma chave fica com o HTML antigo. Ela precisa representar tudo o que a página mostra, inclusive listas de outras entradas e o que vier de <code>process.env</code> ou do relógio. O ambiente não entra na impressão digital: use uma pasta de cache por ambiente.',
      ),
      l(
        'A dependency that changed without a change to the lock file is not seen. Delete the cache folder to render everything.',
        'Uma dependência que muda sem alterar o lock file não é percebida. Apague a pasta de cache para renderizar tudo.',
      ),
      l(
        'Always produced again: <code>staticPaths</code> files, <code>404.html</code>, <code>_redirects</code>, <code>_headers</code>, <code>sitemap.xml</code> and the llms files. A reused page goes through <code>checkLinks</code>, <code>budgets</code>, the route report and <code>preloadIslands</code> with the same bytes as a rendered one.',
        'Sempre gerados de novo: arquivos de <code>staticPaths</code>, <code>404.html</code>, <code>_redirects</code>, <code>_headers</code>, <code>sitemap.xml</code> e os arquivos llms. A página reaproveitada passa por <code>checkLinks</code>, <code>budgets</code>, o relatório de rotas e <code>preloadIslands</code> com os mesmos bytes de uma renderizada.',
      ),
      l(
        'With <code>llms: true</code>, a build that reused a page and would write different llms files renders everything again. Declare collections at module level, not inside a loader.',
        'Com <code>llms: true</code>, o build que reaproveitou uma página e gravaria arquivos llms diferentes renderiza tudo de novo. Declare as coleções no nível do módulo, não dentro de um loader.',
      ),
      l(
        'The cache is <code>dist/.tupik-cache</code>, outside <code>client</code>, so it is not published; <code>incremental: \'.cache/pages\'</code> moves it, for a CI that restores a folder between runs. Restore it only from a build you trust: a stored page is written to the site as it is.',
        'O cache fica em <code>dist/.tupik-cache</code>, fora de <code>client</code>, então não é publicado; <code>incremental: \'.cache/pages\'</code> muda o lugar, para um CI que restaura uma pasta entre execuções. Restaure só de um build em que você confia: a página guardada vai para o site como está.',
      ),
      l(
        'A cache that is missing, damaged or from another fingerprint is ignored with one log line and the build renders everything. A build that fails keeps the cache of the last one that passed.',
        'Um cache ausente, danificado ou de outra impressão digital é ignorado, com uma linha no log, e o build renderiza tudo. Um build que falha mantém o cache do último que passou.',
      ),
    ),
  ),
  section(
    l('Client-side router', 'Roteador no cliente'),
    p(
      'By default every navigation loads a page and each island is a separate tree. For a part of the site that works as an application, <code>@tupik/pages/router</code> (0.16.0) renders all the screens as one Preact tree, with shared context, and moves between them without loading a page:',
      'Por padrão, toda navegação carrega uma página e cada ilha é uma árvore separada. Para uma parte do site que funciona como aplicação, o <code>@tupik/pages/router</code> (0.16.0) renderiza todas as telas como uma única árvore Preact, com contexto compartilhado, e troca de tela sem carregar uma página:',
    ),
    code(
      `import { island } from '@tupik/pages';
import { Link, Router, useRouter, type RouteDefinition, type RouteProps } from '@tupik/pages/router';

function List({ query }: RouteProps) {
  return (
    <main>
      <h1>Articles</h1>
      <p>Page {query['page'] ?? '1'}</p>
      <Link to="/reader/posts/hello">Hello</Link>
    </main>
  );
}

function Post({ params }: RouteProps<'/reader/posts/:slug'>) {
  const { navigate } = useRouter();
  return (
    <main>
      <h1>{params.slug}</h1>
      <button onClick={() => navigate('/reader?page=1', { replace: true })}>Back to the list</button>
    </main>
  );
}

const routes: readonly RouteDefinition[] = [
  { pattern: '/reader', component: List, title: 'Articles' },
  { pattern: '/reader/posts/:slug', component: Post, title: ({ params }) => 'Article: ' + params['slug'] },
];

export const Reader = () => <Router routes={routes} notFound={() => <h1>Not found</h1>} />;
export default island('Reader', Reader, { hydrate: 'only' }); // «browser only|só no navegador»`,
      'src/islands/Reader.tsx',
    ),
    p('One page file answers every address of the application, so a reload opens the same screen:', 'Um arquivo de página responde por todos os endereços da aplicação, então recarregar abre a mesma tela:'),
    code(
      `import { definePage } from '@tupik/pages';
import Reader from '../../islands/Reader.js';

export default definePage({ access: 'public', title: 'Reader', component: () => <Reader /> });`,
      'src/pages/reader/[...path].tsx',
    ),
    list(
      l(
        'Patterns are those of <code>href</code>, with the whole path, in any order: static text wins over a parameter, and a parameter over a wildcard. <code>params</code> and <code>query</code> are decoded; a repeated key has its first value in <code>query</code> and all of them in <code>searchParams.getAll(key)</code>.',
        'Os padrões são os do <code>href</code>, com o caminho inteiro, em qualquer ordem: texto fixo vence parâmetro, e parâmetro vence wildcard. <code>params</code> e <code>query</code> vêm decodificados; uma chave repetida tem o primeiro valor em <code>query</code> e todos em <code>searchParams.getAll(chave)</code>.',
      ),
      l(
        '<code>Link</code> handles a plain left click. Modifier keys, other buttons, <code>target</code>, <code>download</code>, <code>rel="external"</code> and other sites are left to the browser. For a page outside the Router, use a plain <code>&lt;a&gt;</code>.',
        'O <code>Link</code> trata o clique esquerdo simples. Teclas modificadoras, outros botões, <code>target</code>, <code>download</code>, <code>rel="external"</code> e outros sites ficam com o navegador. Para uma página fora do Router, use um <code>&lt;a&gt;</code> comum.',
      ),
      l(
        '<code>navigate(to, { replace, scroll, focus })</code> takes only a path that starts with a single <code>/</code>; anything else throws a <code>TypeError</code>. Back and forward update the screen; a direct <code>history.pushState</code> does not.',
        '<code>navigate(to, { replace, scroll, focus })</code> aceita só um caminho que começa com uma única <code>/</code>; o resto lança <code>TypeError</code>. Voltar e avançar atualizam a tela; um <code>history.pushState</code> direto, não.',
      ),
      l(
        'When the path changes, the focus moves to the first <code>h1</code> or <code>[data-route-title]</code>, so screen readers announce the new screen; turn it off with <code>focusTitle={false}</code>. Returning from a lazy route that was still loading moves the focus to the title when the path changed. A successful <code>reset</code> moves it whenever <code>focusTitle</code> allows it and the navigation did not pass <code>focus: false</code>, including at mount and on a query-only change. The loading fallback never takes it. A push or replace scrolls to the fragment or to the top, unless <code>scroll: false</code>.',
        'Quando o caminho muda, o foco vai para o primeiro <code>h1</code> ou <code>[data-route-title]</code>, e leitores de tela anunciam a nova tela; desligue com <code>focusTitle={false}</code>. Voltar de uma rota lazy que ainda carregava leva o foco ao título quando o caminho mudou. Um <code>reset</code> que funciona o leva sempre que <code>focusTitle</code> permite e a navegação não passou <code>focus: false</code>, inclusive no mount e numa mudança só de query. O fallback de loading nunca o recebe. Um push ou replace rola até o fragmento ou o topo, a menos que receba <code>scroll: false</code>.',
      ),
      l(
        'The <code>title</code> of a route sets <code>document.title</code>. A route without one, and the unmount, bring back the title from before.',
        'O <code>title</code> de uma rota define <code>document.title</code>. Uma rota sem ele, e a desmontagem, trazem de volta o título anterior.',
      ),
      l(
        'There is no server rendering or data loader, and page files are not read. Screens fetch their own data, and each request needs its own <code>access</code>. Use ordinary pages for content that search engines read.',
        'Não há renderização no servidor nem loader de dados, e os arquivos de página não são lidos. As telas buscam os próprios dados, e cada requisição precisa do próprio <code>access</code>. Use páginas comuns para conteúdo lido por buscadores.',
      ),
    ),
    p(
      'The <code>layouts</code> of a route (0.17.0) go around its screen, from the outermost to the innermost. The ones two routes have in common, counted from the first, stay mounted when the app moves between them, with their state, fields and effects:',
      'Os <code>layouts</code> de uma rota (0.17.0) envolvem a tela, do mais externo ao mais interno. Os que duas rotas têm em comum, contados a partir do primeiro, continuam montados na troca de uma para a outra, com estado, campos e efeitos:',
    ),
    code(
      `import { useState } from 'preact/hooks';
import { Link, Router, type LayoutProps, type RouteDefinition } from '@tupik/pages/router';
import { DocsIndex, DocsPage, Home, Lost } from './screens.js';

function AppShell({ children }: LayoutProps) {
  const [open, setOpen] = useState(true); // «survives every navigation below|sobrevive a toda navegação abaixo»
  return (
    <div>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      <nav hidden={!open}><Link to="/app/docs">Docs</Link></nav>
      <main>{children}</main>
    </div>
  );
}

const DocsLayout = ({ children }: LayoutProps) => <section>{children}</section>;

const routes: readonly RouteDefinition[] = [
  { pattern: '/app', component: Home, layouts: [AppShell] },
  { pattern: '/app/docs', component: DocsIndex, layouts: [AppShell, DocsLayout] },
  { pattern: '/app/docs/:slug', component: DocsPage, layouts: [AppShell, DocsLayout] },
  { pattern: '/app/*path', component: Lost, layouts: [AppShell] }, // «not found, inside the shell|não encontrado, dentro da casca»
];

export const App = () => <Router routes={routes} />;`,
      'src/islands/App.tsx',
    ),
    list(
      l(
        'A layout receives the props of the current route plus <code>children</code>, and <code>useRouter()</code> and <code>Link</code> work in it. From <code>[Shell, Docs]</code> to <code>[Shell, Admin]</code>, <code>Shell</code> stays and <code>Docs</code> is unmounted; a route without <code>layouts</code> unmounts both.',
        'Um layout recebe as props da rota atual mais <code>children</code>, e <code>useRouter()</code> e <code>Link</code> funcionam nele. De <code>[Shell, Docs]</code> para <code>[Shell, Admin]</code>, <code>Shell</code> continua e <code>Docs</code> é desmontado; uma rota sem <code>layouts</code> desmonta os dois.',
      ),
      l(
        'Define each layout once, at the top level of a module: a component created on every render starts again each time.',
        'Defina cada layout uma vez, no nível do módulo: um componente criado a cada render recomeça toda vez.',
      ),
      l(
        '<code>notFound</code> has no layouts; a wildcard route shows a not found screen inside the shell. Keep the <code>h1</code> in the screen, or point <code>titleSelector</code> to its title, because the focus goes to the first one found.',
        '<code>notFound</code> não tem layouts; uma rota wildcard mostra a tela de não encontrado dentro da casca. Deixe o <code>h1</code> na tela, ou aponte <code>titleSelector</code> para o título dela, porque o foco vai para o primeiro encontrado.',
      ),
      l(
        'They are separate from the <code>_layout.tsx</code> files, which the server renders around a page and the Router does not read.',
        'Eles são separados dos arquivos <code>_layout.tsx</code>, que o servidor renderiza em volta de uma página e o Router não lê.',
      ),
    ),
    p(
      'A route with <code>lazy</code> instead of <code>component</code> (0.18.0) loads its screen the first time it is needed, in a script of its own. <code>loading</code> and <code>error</code> are shown inside the layouts, for the whole Router or for one route:',
      'Uma rota com <code>lazy</code> em vez de <code>component</code> (0.18.0) carrega a tela na primeira vez que ela é necessária, em um script próprio. <code>loading</code> e <code>error</code> aparecem dentro dos layouts, para o Router inteiro ou para uma rota:',
    ),
    code(
      `import { ErrorBoundary, Router, type ErrorFallbackProps, type RouteDefinition, type RouteErrorProps } from '@tupik/pages/router';
import { AppShell, Home } from './screens.js';
import { collector } from '../collector.js';

const Loading = () => <p role="status">Loading…</p>;

const Failed = ({ reset }: RouteErrorProps) => (
  <div role="alert">
    <p>This screen did not load.</p>
    <button onClick={reset}>Try again</button>
  </div>
);

const Crashed = ({ reset }: ErrorFallbackProps) => <button onClick={reset}>Start again</button>;

const routes: readonly RouteDefinition[] = [
  { pattern: '/app', component: Home, layouts: [AppShell] },
  { pattern: '/app/reports', lazy: () => import('../screens/Reports.js'), layouts: [AppShell] },
];

export const App = () => (
  <ErrorBoundary fallback={Crashed}> {/* «errors the Router does not take|erros que o Router não captura» */}
    <Router
      routes={routes}
      loading={Loading}
      error={Failed}
      onError={(error, { pattern, phase }) => collector.capture(error, { pattern, phase })}
    />
  </ErrorBoundary>
);`,
      'src/islands/App.tsx',
    ),
    list(
      l(
        'The loader runs once per route: a loaded screen renders at once. When the person moves on before a screen arrives, only the last navigation decides what is shown. The focus waits for the screen, so give <code>loading</code> a <code>role="status"</code>. A loading fallback that throws shows <code>error</code> and ends the navigation with <code>error</code>; the ready screen replaces it in the same layouts.',
        'O loader executa uma vez por rota: uma tela já carregada aparece na hora. Se a pessoa sai antes de a tela chegar, só a última navegação decide o que aparece. O foco espera a tela, então dê <code>role="status"</code> ao <code>loading</code>. Um fallback de loading que lança mostra <code>error</code> e termina a navegação com <code>error</code>; a tela pronta o substitui nos mesmos layouts.',
      ),
      l(
        '<code>Link</code> loads the screen when the pointer or the focus reaches it; <code>prefetch={false}</code> turns it off, and <code>useRouter().prefetch(to)</code> does it from code. A prefetch that fails is silent, and the navigation tries again.',
        'O <code>Link</code> carrega a tela quando o ponteiro ou o foco chega nele; <code>prefetch={false}</code> desliga, e <code>useRouter().prefetch(to)</code> faz o mesmo pelo código. Uma pré-carga que falha é silenciosa, e a navegação tenta de novo.',
      ),
      l(
        '<code>onError</code> is called once per error, with <code>phase</code> <code>\'load\'</code> or <code>\'render\'</code> (render covers the screen, its <code>loading</code>, its <code>title</code>, its <code>meta</code> and a layout). <code>reset</code> renders the screen again or calls the loader again, and any navigation clears the error. With neither <code>error</code> nor <code>onError</code>, the error goes to the boundary above the Router; a layout error is shown outside all the layouts of the route (healthy outer layouts unmount and mount again on reset or the next navigation), and the navigation ends with <code>error</code> before the error leaves.',
        '<code>onError</code> é chamado uma vez por erro, com <code>phase</code> <code>\'load\'</code> ou <code>\'render\'</code> (render cobre a tela, o <code>loading</code>, o <code>title</code>, o <code>meta</code> e um layout). <code>reset</code> renderiza a tela de novo ou chama o loader de novo, e qualquer navegação limpa o erro. Sem <code>error</code> nem <code>onError</code>, o erro sobe para o limite acima do Router; um erro de layout é mostrado fora de todos os layouts da rota (layouts externos saudáveis desmontam e voltam a montar no reset ou na próxima navegação), e a navegação termina com <code>error</code> antes de o erro sair.',
      ),
      l(
        'An error in an event handler, a timer or a promise is not caught by any boundary: handle it in the screen, and let <code>reportErrors</code> send the rest.',
        'Um erro em um handler de evento, um timer ou uma promise não é capturado por nenhum limite: trate na tela, e deixe o <code>reportErrors</code> enviar o resto.',
      ),
      l(
        '<code>lazy</code> loads only the component: no data, no prerender and no streaming.',
        '<code>lazy</code> carrega só o componente: sem dados, sem prerender e sem streaming.',
      ),
    ),
    p(
      'For a progress bar, the Router dispatches <code>tk:navigation-start</code> and <code>tk:navigation-end</code> on <code>window</code> when the path or the query changes. Every start has exactly one end, whose <code>status</code> is <code>loaded</code>, <code>error</code> or <code>cancelled</code>; the first render, a fragment and a prefetch fire none. A failure in <code>title</code>, <code>meta</code>, <code>loading</code>, a screen or a layout during the render ends its navigation with <code>error</code>, before the error can leave the Router; an error thrown later, as in a passive <code>useEffect</code>, arrives after the navigation already ended as loaded:',
      'Para uma barra de progresso, o Router dispara <code>tk:navigation-start</code> e <code>tk:navigation-end</code> em <code>window</code> quando o caminho ou a query muda. Todo início tem exatamente um fim, com <code>status</code> <code>loaded</code>, <code>error</code> ou <code>cancelled</code>; a primeira renderização, um fragmento e uma pré-carga não disparam nenhum. Uma falha em <code>title</code>, <code>meta</code>, <code>loading</code>, uma tela ou um layout durante a renderização termina a navegação com <code>error</code>, antes que o erro possa sair do Router; um erro lançado depois, como em um <code>useEffect</code> passivo, chega depois de a navegação já ter terminado como loaded:',
    ),
    code(
      `import { useEffect, useState } from 'preact/hooks';

export function ProgressBar() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => { timer = setTimeout(() => setBusy(true), 150); }; // «no flash when the screen is ready|sem piscar quando a tela está pronta»
    const end = () => { clearTimeout(timer); setBusy(false); };
    window.addEventListener('tk:navigation-start', start);
    window.addEventListener('tk:navigation-end', end);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('tk:navigation-start', start);
      window.removeEventListener('tk:navigation-end', end);
    };
  }, []);
  return busy ? <progress aria-label="Loading the screen" /> : null;
}`,
      'src/islands/ProgressBar.tsx',
    ),
    p(
      'A route can describe the document head with <code>meta</code> (0.19.0): a <code>description</code> and a <code>robots</code> meta tag and a <code>canonical</code> link. The Router applies them on every navigation, including back and forward, and restores what the document had before on a field the route leaves out:',
      'Uma rota pode descrever o head do documento com <code>meta</code> (0.19.0): uma metatag <code>description</code>, uma <code>robots</code> e um link <code>canonical</code>. O Router as aplica em toda navegação, inclusive voltar e avançar, e restaura o que o documento tinha antes no campo que a rota deixa de fora:',
    ),
    code(
      `import type { RouteDefinition, RouteMeta, RouteProps } from '@tupik/pages/router';

const articleMeta = ({ params, query }: RouteProps): RouteMeta => ({
  description: 'Article ' + params['slug'],
  canonical: '/posts/' + params['slug'], // «as written: relative or absolute|como foi escrito: relativo ou absoluto»
  robots: query['page'] === undefined ? 'index, follow' : 'noindex, follow',
});

const routes: readonly RouteDefinition[] = [
  {
    pattern: '/',
    component: Home,
    title: 'Home',
    meta: { description: 'Guides for the reader', robots: 'index, follow', canonical: 'https://example.com/' },
  },
  { pattern: '/posts/:slug', component: Post, title: ({ params }) => 'Article: ' + params['slug'], meta: articleMeta },
  { pattern: '/reader', component: List, title: 'Articles' }, // «no meta: the old head returns|sem meta: o head anterior volta»
];`,
      'src/islands/App.tsx',
    ),
    list(
      l(
        '<code>description</code> is <code>&lt;meta name="description" content="..."&gt;</code>, <code>robots</code> is <code>&lt;meta name="robots" content="..."&gt;</code>, and <code>canonical</code> is <code>&lt;link rel="canonical" href="..."&gt;</code>. The Router updates an existing element or creates one, using attributes (never HTML), so a value is written as it is.',
        '<code>description</code> é <code>&lt;meta name="description" content="..."&gt;</code>, <code>robots</code> é <code>&lt;meta name="robots" content="..."&gt;</code>, e <code>canonical</code> é <code>&lt;link rel="canonical" href="..."&gt;</code>. O Router atualiza um elemento existente ou cria um, usando atributos (nunca HTML), então um valor é escrito como está.',
      ),
      l(
        'A missing field, a route without <code>meta</code> or the unmount restores the value from before the Router or removes an element it created; metadata never leaks from one route to another. An empty string is a value: it sets <code>content=""</code> or <code>href=""</code>.',
        'Um campo ausente, uma rota sem <code>meta</code> ou a desmontagem restaura o valor de antes do Router ou remove um elemento que ele criou; metadado nunca vaza de uma rota para outra. Uma string vazia é um valor: define <code>content=""</code> ou <code>href=""</code>.',
      ),
      l(
        '<code>canonical</code> is accepted as written, relative or absolute. The Router does not build it from the URL: pass the address you want. <code>meta</code> may be a function of <code>RouteProps</code>, called like <code>title</code> and deterministic in its props. If <code>meta</code> throws, the error follows the same path as a <code>title</code> that throws (<code>error</code>, <code>onError</code>, the boundary above the Router and <code>tk:navigation-end</code> with <code>error</code>) without applying metadata halfway.',
        '<code>canonical</code> é aceito como foi escrito, relativo ou absoluto. O Router não o monta a partir da URL: passe o endereço desejado. <code>meta</code> pode ser uma função de <code>RouteProps</code>, chamada como <code>title</code> e determinística nos props. Se <code>meta</code> lançar, o erro segue o mesmo caminho de um <code>title</code> que lança (<code>error</code>, <code>onError</code>, o limite acima do Router e <code>tk:navigation-end</code> com <code>error</code>) sem aplicar metadado pela metade.',
      ),
      l(
        'Limits: only <code>description</code>, <code>robots</code> and <code>canonical</code>; no Open Graph or Twitter cards, <code>&lt;html lang&gt;</code>, JSON-LD or dates; no automatic canonical from the URL. <code>notFound</code> has no <code>RouteDefinition</code> and therefore no <code>meta</code>; layouts and <code>_layout.tsx</code> files do not define it either (the server head of <code>_layout.tsx</code> is separate). The Router runs in the browser only, so there is no SSR head, and one Router per page manages the head. <code>document.title</code> stays on <code>title</code>.',
        'Limites: só <code>description</code>, <code>robots</code> e <code>canonical</code>; sem Open Graph nem cards do Twitter, <code>&lt;html lang&gt;</code>, JSON-LD ou datas; sem canonical automático a partir da URL. <code>notFound</code> não tem <code>RouteDefinition</code> e, portanto, não tem <code>meta</code>; layouts e arquivos <code>_layout.tsx</code> também não o definem (o head do servidor do <code>_layout.tsx</code> é separado). O Router executa só no navegador, então não há head por SSR, e um Router por página gerencia o head. <code>document.title</code> continua em <code>title</code>.',
      ),
    ),
    p(
      'In a test, <code>mountRoute</code> sets the address and the Router reads it. <code>matchPath</code>, <code>matchRoutes</code> and <code>parseRouteUrl</code> are pure and work in Node without a DOM.',
      'Em um teste, <code>mountRoute</code> define o endereço e o Router o lê. <code>matchPath</code>, <code>matchRoutes</code> e <code>parseRouteUrl</code> são puras e funcionam no Node sem DOM.',
    ),
  ),
  section(
    l('Testing a component at a route', 'Testar um componente em uma rota'),
    p(
      '<code>@tupik/pages/testing</code> (0.15.0) sets the address a component reads from <code>location</code>, renders it in jsdom and puts everything back:',
      '<code>@tupik/pages/testing</code> (0.15.0) define o endereço que um componente lê de <code>location</code>, renderiza o componente no jsdom e desfaz tudo no fim:',
    ),
    code(
      `// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { mountRoute } from '@tupik/pages/testing';

function Results({ limit }: { limit: number }) {
  const query = new URLSearchParams(location.search);
  return <p>{query.getAll('tag').join(', ') + ' (' + limit + ')'}</p>;
}

it('lists the tags of the address', () => {
  const page = mountRoute(Results, {
    route: '/shops/:shop',
    params: { shop: 'tea house' },
    query: { tag: ['green', 'black'] },
    props: { limit: 10 },
  });
  expect(page.url).toBe('/shops/tea%20house?tag=green&tag=black');
  expect(page.container.textContent).toBe('green, black (10)');
  page.unmount(); // «removes the container and restores the address|remove o container e restaura o endereço»
});`,
      'src/results.test.tsx',
    ),
    p(
      'Install <code>jsdom</code> as a development dependency. To render with something else, set only the address:',
      'Instale o <code>jsdom</code> como dependência de desenvolvimento. Para renderizar de outra forma, defina só o endereço:',
    ),
    code(
      `import { setTestRoute } from '@tupik/pages/testing';

const { url, restore } = setTestRoute({ route: '/search', query: '?q=tea', hash: 'results' });
// «render and check here|renderize e verifique aqui»
restore();`,
      'src/search.test.tsx',
    ),
    list(
      l(
        'The helper is not a router. It prepares the address and renders one component: it does not check that the route exists, run a loader or a layout, or pass the parameters to the component.',
        'O helper não é um roteador. Ele prepara o endereço e renderiza um componente: não confere se a rota existe, não executa loader nem layout e não passa os parâmetros ao componente.',
      ),
      l(
        '<code>params</code> are checked and encoded as in <code>href</code>. In a <code>query</code> object, an array repeats the key, <code>null</code>, <code>undefined</code> and <code>[]</code> are left out, and an empty string stays as <code>key=</code>.',
        'Os <code>params</code> são conferidos e codificados como no <code>href</code>. Em uma <code>query</code> em objeto, um array repete a chave, <code>null</code>, <code>undefined</code> e <code>[]</code> ficam de fora, e uma string vazia aparece como <code>key=</code>.',
      ),
      l(
        '<code>routeUrl(options)</code> returns the same address as text. It is pure and works in Node without a DOM.',
        '<code>routeUrl(options)</code> devolve o mesmo endereço como texto. É pura e funciona no Node sem DOM.',
      ),
      l(
        '<code>rerender(props)</code> renders again at the same address. A <code>container</code> you pass is emptied by <code>unmount</code>, not removed. If a render throws, everything is cleaned up before the error reaches the test.',
        '<code>rerender(props)</code> renderiza de novo no mesmo endereço. Um <code>container</code> seu é esvaziado pelo <code>unmount</code>, não removido. Se uma renderização lança um erro, tudo é limpo antes de o erro chegar ao teste.',
      ),
      l(
        'Effects and state updates run later, as Preact schedules them: wait for them with <code>vi.waitFor</code>.',
        'Efeitos e mudanças de estado executam depois, quando o Preact os agenda: espere por eles com <code>vi.waitFor</code>.',
      ),
    ),
  ),
  section(
    l('Deploy', 'Deploy'),
    p('On Node.js, <code>withStatic</code> serves the client files and falls back to the app:', 'No Node.js, o <code>withStatic</code> serve os arquivos do cliente e passa o resto ao app:'),
    code(snippet.node, 'server.mjs'),
    p(
      '<code>withStatic</code> sends the security headers of the build with every file (from <code>_headers</code>, or the <code>headers</code> option) and answers <code>If-None-Match</code> with <code>304</code>: each file has a strong <code>ETag</code>.',
      'O <code>withStatic</code> envia os headers de segurança do build em cada arquivo (do <code>_headers</code>, ou da opção <code>headers</code>) e responde <code>If-None-Match</code> com <code>304</code>: cada arquivo tem um <code>ETag</code> forte.',
    ),
    p(
      'A fully static site builds with the <code>node</code> target and publishes only <code>dist/client</code>. Cloudflare Pages has no <code>html_handling</code> setting and serves <code>about.html</code> at <code>/about</code>, so pair it with <code>htmlFiles: \'file\'</code>.',
      'Um site totalmente estático gera com o target <code>node</code> e publica só o <code>dist/client</code>. O Cloudflare Pages não tem a opção <code>html_handling</code> e serve <code>about.html</code> em <code>/about</code>, então combine com <code>htmlFiles: \'file\'</code>.',
    ),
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
    l('One build for every environment', 'Um build para todos os ambientes'),
    p(
      'Promoting the build that staging tested, instead of building again for production, only works when nothing of the environment was written into it. Vite replaces <code>import.meta.env.X</code> with its value while it builds, in the client bundle and in the server bundle. Read what differs between environments when the app runs.',
      'Promover o build que o staging testou, em vez de gerar outro para produção, só funciona quando nada do ambiente ficou gravado nele. O Vite troca <code>import.meta.env.X</code> pelo valor durante o build, no bundle do cliente e no do servidor. Leia o que muda entre ambientes quando o app roda.',
    ),
    code(
      `import { createApp, createModule } from '@tupik/core';
import { defineEnv, oneOf, publicEnv, secret, url } from '@tupik/env';
import type { InferEnv } from '@tupik/env';

export const definition = defineEnv({
  API_URL: url(),
  STAGE: oneOf(['staging', 'production']),
  SESSION_SECRET: secret({ minLength: 32 }),
});

// «The only variables that leave the server. A secret listed here throws.|As únicas variáveis que saem do servidor. Um segredo listado aqui lança erro.»
const PUBLIC = ['API_URL', 'STAGE'] as const;

export function createSite(env: InferEnv<typeof definition>) {
  const config = createModule().get('/config.json', {
    access: 'public',
    // «Answered per request from the running environment.|Respondido por requisição a partir do ambiente que está rodando.»
    handler: (ctx) => ctx.header('cache-control', 'no-store').json(publicEnv(definition, env, PUBLIC)),
  });
  return createApp().register(config).register(pages).notFound(pages.notFound);
}

// «src/node.ts: the values of the machine that runs the build.|src/node.ts: os valores da máquina que roda o build.»
serve(withStatic(createSite(definition.parse()), { dir: 'dist/client' }), { port: 3000 });`,
      'src/app.ts',
    ),
    list(
      l(
        'On the server, read the environment at startup (<code>definition.parse()</code> on Node.js and Bun) or per request (<code>withEnv</code> and <code>ctx.runtime.env</code> on Workers), never through <code>import.meta.env</code>.',
        'No servidor, leia o ambiente na inicialização (<code>definition.parse()</code> no Node.js e no Bun) ou por requisição (<code>withEnv</code> e <code>ctx.runtime.env</code> no Workers), nunca por <code>import.meta.env</code>.',
      ),
      l(
        'In the browser, a page rendered per request passes the values as props from its loader to its islands. A prerendered page is one HTML file for every environment, so its islands fetch <code>/config.json</code> once and share the promise.',
        'No navegador, a página renderizada por requisição passa os valores como props do loader para as ilhas. A página pré-renderizada é um arquivo HTML para todos os ambientes, então as ilhas dela buscam <code>/config.json</code> uma vez e compartilham a promise.',
      ),
      l(
        '<a href="/docs/env/"><code>publicEnv</code></a> copies only the names listed and refuses a <code>secret()</code>, a binding and an undeclared name. What it returns is public: anyone can open <code>/config.json</code>. A publishable key belongs there; a token that grants anything does not.',
        'O <a href="/docs/env/"><code>publicEnv</code></a> copia só os nomes listados e recusa um <code>secret()</code>, um binding e um nome não declarado. O que ele devolve é público: qualquer um abre <code>/config.json</code>. Uma chave publicável cabe ali; um token que concede algum acesso, não.',
      ),
      l(
        '<code>import.meta.env.DEV</code>, <code>PROD</code>, <code>MODE</code> and <code>BASE_URL</code> describe the build itself and stay. Search the source for any other <code>import.meta.env.</code> before promoting: each one is a value frozen at build time.',
        '<code>import.meta.env.DEV</code>, <code>PROD</code>, <code>MODE</code> e <code>BASE_URL</code> descrevem o próprio build e podem ficar. Procure qualquer outro <code>import.meta.env.</code> no código antes de promover: cada um é um valor congelado no build.',
      ),
      l(
        'What a prerendered page shows is frozen too: an absolute URL in the HTML (<code>sitemap.origin</code>, a canonical link, <code>hreflang</code>, an Open Graph image) is the one of the build. Give staging the public origin of production and keep it out of search engines at the host, render those pages per request, or accept one build per environment for them.',
        'O que a página pré-renderizada mostra também fica congelado: uma URL absoluta no HTML (<code>sitemap.origin</code>, um link canônico, <code>hreflang</code>, uma imagem Open Graph) é a do build. Dê ao staging a origem pública de produção e impeça que os buscadores o indexem no host, renderize essas páginas por requisição, ou aceite um build por ambiente para elas.',
      ),
      l(
        'With <code>target: \'static\'</code> there is no server to answer <code>/config.json</code>: serve that one file from the host, written by the deploy of each environment, or keep one build per environment.',
        'Com <code>target: \'static\'</code> não há servidor para responder <code>/config.json</code>: sirva esse arquivo pelo host, gravado pelo deploy de cada ambiente, ou mantenha um build por ambiente.',
      ),
    ),
  ),
  section(
    l('Limits', 'Limites'),
    list(
      l('No API routes inside <code>pages</code>: register them as Tupik modules next to it.', 'Sem rotas de API dentro de <code>pages</code>: registre-as como módulos Tupik ao lado.'),
      l('Preact, rendered whole with <code>renderToString</code>: no streaming or Suspense.', 'Preact, renderizado inteiro com <code>renderToString</code>: sem streaming nem Suspense.'),
      l('View transitions work between full page loads. The client-side router runs in the browser only, without data loaders.', 'As transições funcionam entre carregamentos de página inteiros. O roteador no cliente executa só no navegador, sem loaders de dados.'),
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
  section(
    l('Versioning and stability', 'Versões e estabilidade'),
    p('<code>@tupik/pages</code> is 0.x. Within it:', 'O <code>@tupik/pages</code> está na 0.x. Nessa fase:'),
    list(
      l(
        'A minor release (0.2 to 0.3) may change behaviour and types, and may remove what an earlier minor announced.',
        'Uma versão minor (0.2 para 0.3) pode mudar comportamento e tipos, e pode remover o que uma minor anterior anunciou.',
      ),
      l('A patch release (0.2.1 to 0.2.2) never breaks a documented API.', 'Uma versão patch (0.2.1 para 0.2.2) nunca quebra uma API documentada.'),
      l(
        'A removal is announced one minor ahead, in the CHANGELOG, and the next minor removes it.',
        'Uma remoção é anunciada no CHANGELOG uma minor antes de acontecer.',
      ),
      l(
        'Version 1.0 comes when <code>createPages</code>, <code>definePage</code> and <code>defineCollection</code> are stable; from then on their options and return types change only in a major release.',
        'A 1.0 chega quando <code>createPages</code>, <code>definePage</code> e <code>defineCollection</code> estiverem estáveis; a partir daí as opções e os tipos de retorno só mudam numa versão major.',
      ),
    ),
  ),
];
