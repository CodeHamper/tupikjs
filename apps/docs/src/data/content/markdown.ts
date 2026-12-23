import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { markdownReferenceSections } from './markdown-reference';
import * as snippet from './markdown-snippets';

/** Página do renderizador Markdown do @tupik/pages: por que usar, números medidos, uso e migração. */

const markdown: ContentGuide = {
  slug: 'markdown',
  lead: l(
    'Markdown to safe HTML in one call, with no package to add: CommonMark and GitHub Markdown, checked against the reference parser, as fast as the fastest renderers and sanitized by default.',
    'Markdown para HTML seguro numa chamada, sem pacote para adicionar: CommonMark e Markdown do GitHub, conferidos com o parser de referência, tão rápido quanto os renderizadores mais rápidos e sanitizado por padrão.',
  ),
  sections: [
    section(
      l('Why a built-in renderer', 'Por que um renderizador embutido'),
      p(
        'Rendering Markdown safely usually means assembling a pipeline: a parser, a GFM plugin, a bridge to HTML, a raw HTML plugin, a sanitizer, a slug plugin and a stringifier. Each one is a package to install, update and audit, and the safety depends on remembering the sanitizer in the right place. Tupik does the whole job in one function you already have.',
        'Renderizar Markdown com segurança costuma exigir montar um pipeline: um parser, um plugin de GFM, uma ponte para HTML, um plugin de HTML cru, um sanitizador, um plugin de slug e um serializador. Cada um é um pacote para instalar, atualizar e auditar, e a segurança depende de lembrar do sanitizador no lugar certo. O Tupik faz tudo isso numa função que já vem no pacote.',
      ),
      list(
        l('<strong>Nothing to install.</strong> It ships inside <code>@tupik/pages</code>, with no dependency of its own: no supply chain to watch, no plugin versions to keep in step.', '<strong>Nada para instalar.</strong> Vem dentro do <code>@tupik/pages</code>, sem dependências próprias. Não há cadeia de pacotes para vigiar nem versões de plugins para manter em sincronia.'),
        l('<strong>Safe without a sanitizer.</strong> Raw HTML is escaped unless you list the element, URLs are checked, and dangerous elements cannot be allowed even by mistake.', '<strong>Seguro sem sanitizador.</strong> HTML cru é escapado a não ser que você liste o elemento, URLs são conferidas, e elementos perigosos não podem ser liberados nem por engano.'),
        l('<strong>Fast.</strong> As fast as markdown-it and marked, and about 16 times faster than a unified pipeline doing the same work.', '<strong>Rápido.</strong> Tão rápido quanto markdown-it e marked, e cerca de 16 vezes mais rápido que um pipeline unified fazendo o mesmo trabalho.'),
        l('<strong>Linear on hostile text.</strong> Every scan is linear in the input, with tests that feed it the inputs that broke other parsers.', '<strong>Linear com texto hostil.</strong> Toda leitura é linear no tamanho da entrada, com testes que alimentam as entradas que quebraram outros parsers.'),
        l('<strong>What blogs and docs need, built in.</strong> Syntax highlighting, table of contents, GitHub heading ids, footnotes, task lists, file titles on code blocks and lazy images, with no plugin.', '<strong>O que blogs e docs precisam, embutido.</strong> Realce de código, sumário, ids de título do GitHub, notas de rodapé, listas de tarefas, nome do arquivo nos blocos de código e carregamento lazy de imagens, sem plugin.'),
      ),
    ),
    section(
      l('Easy for people and AI agents', 'Fácil para pessoas e agentes de IA'),
      p(
        'One import, one call, four typed options. There is no plugin order to get right and no unsafe default to forget, so the call is easy to write, for people and for coding agents, and a reviewer reads it in one line:',
        'Um import, uma chamada, quatro opções tipadas. Não há ordem de plugins para acertar nem padrão inseguro para esquecer, então a chamada é fácil de escrever, para pessoas e para agentes de código, e quem revisa lê tudo em uma linha:',
      ),
      code(snippet.renderSnippet, 'src/content.ts'),
      p(
        'Collections render every file once at startup and keep the Markdown as written in <code>body</code>, ready for a <code>.md</code> copy of the page or an <code>llms-full.txt</code> that AI assistants can read:',
        'As coleções renderizam cada arquivo uma vez na inicialização e guardam o Markdown como foi escrito em <code>body</code>, pronto para uma cópia <code>.md</code> da página ou um <code>llms-full.txt</code> que assistentes de IA conseguem ler:',
      ),
      code(snippet.collectionSnippet, 'src/content/lessons.ts'),
    ),
    section(
      l('Measured', 'Medido'),
      table(
        l('Markdown renderers compared', 'Renderizadores Markdown comparados'),
        [l('Setup', 'Montagem'), l('Packages', 'Pacotes'), l('Time, 18 documents', 'Tempo, 18 documentos'), l('Raw HTML', 'HTML cru')],
        [
          [l('<strong>Tupik</strong> (<code>@tupik/pages</code>)', '<strong>Tupik</strong> (<code>@tupik/pages</code>)'), l('<strong>0 extra</strong>', '<strong>0 a mais</strong>'), l('<strong>about 10 ms</strong>', '<strong>cerca de 10 ms</strong>'), l('Sanitized, with an allowlist', 'Sanitizado, com lista de liberados')],
          ['markdown-it + footnote, task lists, anchor', l('10 (3.4 MB)', '10 (3,4 MB)'), l('about 11 ms', 'cerca de 11 ms'), l('All escaped, no allowlist', 'Tudo escapado, sem lista')],
          ['marked + heading ids, footnote', l('4 (0.9 MB)', '4 (0,9 MB)'), l('about 13 ms', 'cerca de 13 ms'), l('Passes as is', 'Passa como veio')],
          ['marked + DOMPurify + jsdom', l('34 (26.7 MB)', '34 (26,7 MB)'), l('about 105 ms', 'cerca de 105 ms'), l('Sanitized', 'Sanitizado')],
          ['unified + remark + rehype', l('101 (9.3 MB)', '101 (9,3 MB)'), l('about 160 ms', 'cerca de 160 ms'), l('Sanitized by rehype-sanitize', 'Sanitizado pelo rehype-sanitize')],
        ],
      ),
      p(
        'Measured on 2026-12-10, before this site recorded the <code>@tupik/pages</code> version of each run, with Node.js 24.21.0 on x86-64: median of 30 runs over 18 Markdown documents with code blocks, tables, lists and collapsible answers (145,000 characters), after warm-up. Packages are what <code>npm install</code> puts in <code>node_modules</code>; the unified setup uses remark-gfm, rehype-raw, rehype-sanitize and rehype-slug. The renderer itself adds about 10.6 kB to a bundle, minified and gzipped. Measure on your own content before deciding.',
        'Medido em 2026-12-10, antes de o site registrar a versão do <code>@tupik/pages</code> em cada execução, com Node.js 24.21.0 em x86-64: mediana de 30 rodadas sobre 18 documentos Markdown com blocos de código, tabelas, listas e respostas recolhíveis (145 mil caracteres), depois do aquecimento. Pacotes são o que o <code>npm install</code> põe em <code>node_modules</code>; a montagem unified usa remark-gfm, rehype-raw, rehype-sanitize e rehype-slug. O renderizador em si soma cerca de 10,6 kB ao bundle, minificado e com gzip. Meça com o seu conteúdo antes de decidir.',
      ),
      note(
        'Those 18 documents render to the same HTML as micromark, the CommonMark reference parser behind remark, and the test suite compares both on a set of CommonMark and GFM cases on every change.',
        'Esses 18 documentos geram o mesmo HTML que o micromark, o parser de referência do CommonMark por trás do remark, e a suíte de testes compara os dois num conjunto de casos de CommonMark e GFM a cada mudança.',
      ),
    ),
    ...markdownReferenceSections,
    section(
      l('Moving from unified, remark and rehype', 'Saindo do unified, remark e rehype'),
      p('A typical pipeline for lessons with collapsible answers:', 'Um pipeline típico para lições com respostas recolhíveis:'),
      code(snippet.beforeSnippet, 'before.ts'),
      p('The same output with Tupik:', 'A mesma saída com o Tupik:'),
      code(snippet.afterSnippet, 'after.ts'),
      table(
        l('Plugins and their replacement', 'Plugins e o que os substitui'),
        [l('Plugin', 'Plugin'), l('In Tupik', 'No Tupik')],
        [
          ['remark-parse, remark-rehype, rehype-stringify', l('Built in', 'Embutido')],
          ['remark-gfm', l('Built in: tables, task lists, strikethrough, autolinks, footnotes', 'Embutido: tabelas, tarefas, tachado, links automáticos, notas')],
          ['rehype-raw + rehype-sanitize', l('<code>html: [...]</code>', '<code>html: [...]</code>')],
          ['rehype-slug, github-slugger', l('<code>slugs: \'github\'</code>', '<code>slugs: \'github\'</code>')],
          ['shiki, @shikijs/rehype, rehype-pretty-code', l('<code>highlight: true</code>', '<code>highlight: true</code>')],
          [l('a plugin that collects headings', 'um plugin que coleta títulos'), l('<code>toc</code> from <code>renderMarkdownWithToc</code>', '<code>toc</code> do <code>renderMarkdownWithToc</code>')],
        ],
      ),
      list(
        l('Compare before you switch: render every file with both and diff the HTML. With <code>slugs: \'github\'</code> heading ids stay the same, so existing links keep working.', 'Compare antes de trocar: renderize cada arquivo com os dois e compare o HTML. Com <code>slugs: \'github\'</code> os ids dos títulos continuam iguais, então os links que já existem seguem funcionando.'),
        l('Highlighting is a small lexer per language, not an editor grammar: rare constructs may get no color. If you need exact grammars, keep Shiki in your own <code>render</code>.', 'O realce é um lexer pequeno por linguagem, não uma gramática de editor: construções raras podem ficar sem cor. Se precisar de gramáticas exatas, mantenha o Shiki no seu próprio <code>render</code>.'),
        l('A remark plugin you wrote yourself still fits: a collection takes your own <code>render</code>, as in <a href="/docs/pages/">Pages</a>.', 'Um plugin de remark que você mesmo escreveu ainda cabe: a coleção aceita o seu próprio <code>render</code>, como em <a href="/docs/pages/">Pages</a>.'),
      ),
    ),
  ],
};

export const markdownGuides: readonly ContentGuide[] = [markdown];
