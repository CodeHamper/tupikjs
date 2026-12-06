# Achados do piloto em apps/site

Piloto feito com `@tupik/pages` 0.0.0, `@tupik/ui` 0.1.0, Vite 8.4.1 e Preact 10. As quatro rotas pedidas
(`/`, `/docs/security/`, `/ui/docs/buttons/` e `/metrics/`) foram geradas em `dist/client`, com `404.html` e
`sitemap.xml`. O que segue é o que atrapalhou, faltou ou ficou estranho, com o arquivo do framework envolvido e uma
proposta concreta.

## 1. Todo o CSS do site vai em um arquivo só

**O que aconteceu.** `tupikPages()` monta `assets.styles` lendo apenas o CSS do chunk de entrada do cliente. Como o
piloto importa `@tupik/ui/css`, `global.css`, `shell.css`, `ui-site.css`, `landing.css` e `code.css` em
`src/styles.ts`, o build gerou um único `assets/client-*.css` com 247,85 kB. Todas as rotas baixam o CSS de todas as
outras: a landing carrega estilos de docs e a página de métricas carrega estilos de UI.

**Arquivo.** `packages/pages/src/vite.ts`, função `buildAssets` (lê `chunk.css` do entry do manifesto).

**Proposta.** No build, percorrer o grafo de imports de cada página prerenderizada e emitir um CSS por rota, ou
permitir que a página declare `head.styles` e o plugin resolva esses caminhos para os assets com hash. Um teste de
build pode comparar o CSS de `/` com o de `/docs/security/` e falhar se forem idênticos.

## 2. O `@tupik/ui` não expõe os arquivos que um site estático precisa copiar

**O que aconteceu.** Importar `@tupik/ui/css` funcionou e já trouxe os tokens. Mas `ui.js`, `classes.txt`,
`tokens.css` e os exemplos não têm subpath em `packages/ui/package.json`; o site atual resolve isso com um script
próprio (`apps/docs` copia `dist` para `public/ui/assets`). No piloto, o build avisou duas vezes que
`/fonts/archivo-latin.woff2` e `/fonts/ibm-plex-mono-latin.woff2` não foram resolvidos e continuariam como URLs de
runtime. O piloto contornou copiando `fonts/` e `mascot-tupi.svg` para `public/`; o gap do framework (sem opção
de cópia e sem falhar o build) permanece.

**Arquivo.** `packages/ui/package.json` (mapa `exports`) e `packages/pages/src/vite.ts` (não há opção de copiar
assets).

**Proposta.** Exportar `@tupik/ui/assets/*` e adicionar em `tupikPages` uma opção `copy` (origem e destino) ou um
`publicDir` consciente do workspace. O build deveria falhar, e não só avisar, quando uma URL absoluta de fonte ou
imagem não existir em `dist/client`.

## 3. Idioma antes do paint: resolvido no framework

**O que aconteceu.** O `head.htmlAttrs` permitiu gravar `data-lang`, `data-title-en`, `data-title-pt`,
`data-description-en` e `data-description-pt` no `<html>`. O ilha `LangSwitch` lê `?lang=pt-BR` e o `localStorage`
e aplica tudo no `useEffect`. Até a ilha hidratar, quem abre `?lang=pt-BR` via o efeito vê o HTML em inglês. O site
Astro atual resolve isso com um script inline no `<head>` (`apps/docs/src/components/Head.astro`), que o piloto não
tinha como reproduzir sem um `head` global com scripts.

**Estado.** **Resolvido pelo framework.** `createPages` aceita `htmlAttrs` e `head` globais (com `links` e `scripts`);
`scripts` inline é permitido só no head global e o `render` escapa `</`. O piloto agora usa `createPages({ htmlAttrs,
head: { links, scripts } })` com o script de idioma/tema antes do paint (cópia da lógica do `Head.astro`).

**Arquivo.** `packages/pages/src/index.ts`, `packages/pages/src/render.ts`.

## 4. i18n é uma convenção de CSS copiada de outro app

**O que aconteceu.** O componente `T` renderiza `<span lang="en">` e `<span lang="pt-BR">`; quem esconde o idioma
errado é uma regra de `apps/docs/src/styles/shell.css`:

```css
html:not([data-lang='pt-BR']) [lang='pt-BR'],
html[data-lang='pt-BR'] [lang='en'] { display: none !important; }
```

Sem importar `shell.css`, o piloto mostraria os dois idiomas juntos. O framework não oferece o componente, a regra
nem uma noção de idioma por rota.

**Arquivo.** `packages/pages/src/render.ts` (só existe `lang` e `htmlAttrs`) e `packages/ui/dist/ui.css` (não tem
utilitário de idioma).

**Proposta.** Publicar um `@tupik/ui/i18n.css` (ou uma camada `tk.i18n`) com essas regras e documentar o padrão
`T` mais `data-lang`. Para rotas, um `lang` por página que já emitisse `hreflang` e o atributo `lang` reduziria o
boilerplate.

## 5. Reaproveitar dados de outro app exige alias no Vite e no TypeScript

**O que aconteceu.** O alias `@site-data` para `../docs/src/data` funcionou, mas precisou de três ajustes: o
`resolve.alias` no Vite, `server.fs.allow` na raiz do repositório (o CSS do UI vem por symlink de `packages/`) e
`moduleResolution: "Bundler"` no `tsconfig.json`, porque os dados usam imports sem extensão e `?raw`. O
`import.meta.glob` dentro de `apps/docs/src/data/ui/index.ts` resolveu relativo à pasta real dos dados, não à pasta
do site, o que funciona mas surpreende.

**Arquivo.** `packages/pages/src/vite.ts` (não documenta nem valida `server.fs.allow`) e o contrato de conteúdo de
`packages/pages/src/content.ts`.

**Proposta.** Oferecer uma coleção de conteúdo de primeira classe (`defineCollection` já existe) ou publicar os
dados do docs como pacote (`@tupik/docs-data`). No mínimo, documentar o trio alias, `fs.allow` e resolução
Bundler, com um exemplo copiável.

## 6. Texto de guia com HTML inline força `dangerouslySetInnerHTML`

**O que aconteceu.** Os blocos de `contentGuides` usam `<strong>`, `<code>` e `<a>` no meio do texto. O
`renderMarkdown` de `@tupik/pages/content` escapa HTML cru de propósito, então o piloto não pôde usá-lo para esses
blocos. Preact não tem `set:html`; a saída foi `dangerouslySetInnerHTML` com strings que vêm do próprio repositório.
O mesmo vale para as tabelas e para as notas.

**Arquivo.** `packages/pages/src/markdown.ts` (escape de HTML) e `packages/pages/src/render.ts` (não há componente
de HTML confiável).

**Proposta.** Um componente `RawHtml` (ou `TrustedHtml`) com nome explícito e um `renderMarkdown(source, { html:
'trusted' })` que só aceite marcação de uma lista segura. Assim o caso de documentação fica claro sem espalhar
`dangerouslySetInnerHTML` pelo app.

## 7. Exemplos de UI em iframe não têm pipeline de build

**O que aconteceu.** O modelo `UiBlock` tem `frame: 'iframe'` e espera uma página por exemplo em
`/ui/examples/<slug>/<secao>-<n>/`. O site Astro gera essas páginas e copia os assets; o `tupikPages` não tem
`staticPaths` para exemplos nem cópia de assets. No piloto, os exemplos de botões renderizam só a prévia inline e o
bloco de código; nenhum iframe é gerado.

**Arquivo.** `packages/pages/src/vite.ts` e `packages/pages/src/prerender.ts` (não há convenção para assets de
exemplo).

**Proposta.** Um helper `examplePaths` que receba a coleção e produza as rotas de exemplo e a cópia de assets, ou
um plugin de docs que entenda `frame: 'iframe'` e escreva as páginas no build.

## 8. Barra final e catchall: resolvidos no framework

**O que aconteceu.** Com o padrão, `/metrics/` e `/ui/docs/buttons/` respondiam 308 para `/metrics` e
`/ui/docs/buttons`; os testes que pediam a rota com barra falharam. Foi preciso passar
`trailingSlash: 'always'` em `createPages`. O catchall `[...path]` captura o restante do caminho (inclusive o caso
com barra), então o loader normaliza a barra antes de resolver o guia.

**Estado.** **Resolvido pelo framework (barra final) e tratado no app (catchall).** `createPages` expõe
`trailingSlash: 'always' | 'never'` (default `never`), aplica 308 para a forma não canônica, e gera sitemap/arquivos
na forma canônica. O piloto usa `trailingSlash: 'always'` e os links/canonicals internos têm barra final. O catchall
continua entregando o parâmetro bruto; o loader de `docs/[...path].tsx` remove barras finais antes do lookup.

**Arquivo.** `packages/pages/src/index.ts` (`trailingSlash`, `canonicalPath`), `packages/core/src/router/radix.ts`.

## 9. O HTML não é minificado e o CSS não é dividido

**O que aconteceu.** O JavaScript saiu minificado pelo Vite, mas o HTML ficou legível: 19,7 kB na landing, 40,5 kB
em `/docs/security/`, 30,2 kB em `/ui/docs/buttons/`. O CSS saiu em um arquivo de 247,85 kB (item 1). Não há opção
de minificar HTML no `tupikPages`.

**Arquivo.** `packages/pages/src/vite.ts`, etapa `writePrerendered`.

**Proposta.** Uma opção `minify` (html e css) e um relatório de tamanho por rota no build. O piloto mostra que o
custo de CSS é o maior problema de performance, não o JS.

## 10. `@tupik/pages` está em 0.0.0 e só funciona por workspace

**O que aconteceu.** O site declara `@tupik/pages: workspace:^` e o `pnpm install` resolveu localmente. Um
consumidor externo não tem versão publicada para instalar. Para o piloto não bloqueou, mas impede validar o caminho
real de quem chega pelo npm.

**Arquivo.** `packages/pages/package.json` (versão 0.0.0).

**Proposta.** Publicar uma 0.1.0 com changeset e testar o `apps/site` contra a versão publicada, não só contra o
workspace.

## 11. Faltam atributos de `<body>` e metadados menos comuns

**O que aconteceu.** O `PageHead` tem `htmlAttrs`, mas não `bodyAttrs`; o piloto não precisou de classe por rota,
mas qualquer CSS escopado por rota precisaria de um `<body data-route>`. Também não há `http-equiv` no `meta`
(apenas `name` ou `property`) e não há geração de `robots.txt`, só `sitemap.xml`.

**Arquivo.** `packages/pages/src/render.ts`, tipos `PageHead` e `DocumentParts`, e `packages/pages/src/sitemap.ts`.

**Proposta.** Aceitar `bodyAttrs` no `PageHead`, aceitar `httpEquiv` no `meta` e gerar `robots.txt` a partir das
mesmas opções do sitemap.

## 12. O que funcionou bem

Para não registrar só problemas: `definePage` com `access`, `props` e `load` foi direto; `notFound()` no loader
renderizou o `_404` dentro do layout; `prerender: () => [{ path: 'security' }]` e `() => [{ slug: 'buttons' }]`
geraram exatamente `docs/security/index.html` e `ui/docs/buttons/index.html`; `head` com `canonical`, `alternates`
e `meta` produziu o `<head>` esperado; `sitemap: { origin: 'https://tupik.org' }` escreveu as quatro URLs; e o
`404.html` saiu sozinho. A ilha `LangSwitch` hidratou e o HTML das quatro rotas contém os dois idiomas, o que os
testes de `apps/site/test/site.test.ts` verificam.

## 13. Tipos com `moduleResolution: "Bundler"` (achado antigo, não reproduzido)

**O que aconteceu (registro original).** Havia suspeita de falha de tipos para `@tupik/pages` com resolução Bundler.

**Estado.** **Não se reproduz.** Com `moduleResolution: "Bundler"` em `apps/site/tsconfig.json`, o typecheck passa
(`pnpm --filter @tupik/site typecheck`). A falha anterior era ambiente/pacote não compilado (dist ausente), não um
problema do contrato de tipos do `@tupik/pages`.

**Arquivo.** `apps/site/tsconfig.json` (mantém `Bundler`, necessário para `@site-data/*` com imports sem extensão e
`?raw`).

## Achados de UI (mantidos)

- **8.** O piloto importa apenas CSS (`@tupik/ui/css` e folhas do `apps/docs`). Não há import de `@tupik/ui/js`,
  `ui-motion/js` nem `ui-charts`, então componentes interativos/animados/gráficos não são exercitados aqui.
- **9.** A página de botões usa `renderMarkdown` de `@tupik/pages/content` para o bloco `md` do modelo de UI (que
  escapa HTML/link scheme), mas os blocos `html`/preview ainda dependem de HTML confiável vindo dos dados e do
  `dangerouslySetInnerHTML` no render. O pipeline de exemplos em iframe do site Astro (`frame: 'iframe'`, assets
  por exemplo) continua fora do piloto.
