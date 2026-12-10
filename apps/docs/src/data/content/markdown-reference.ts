import { l } from '../i18n';
import { code, list, p, section, table, type GuideSection } from '../guide-blocks';
import * as snippet from './markdown-snippets';

/** Sintaxe, opções, segurança e diferenças do renderizador Markdown do @tupik/pages, espelho do README. */

export const markdownReferenceSections: readonly GuideSection[] = [
  section(
    l('What it covers', 'O que cobre'),
    p(
      'All of CommonMark and the GitHub extensions most documents use. One document with almost everything:',
      'Todo o CommonMark e as extensões do GitHub que a maioria dos documentos usa. Um documento com quase tudo:',
    ),
    code(snippet.syntaxSnippet, 'lesson.md'),
    table(
      l('Syntax', 'Sintaxe'),
      [l('Feature', 'Recurso'), l('Output', 'Saída')],
      [
        [l('Headings with <code>#</code>, or underlined with <code>===</code> and <code>---</code>', 'Títulos com <code>#</code>, ou sublinhados com <code>===</code> e <code>---</code>'), l('<code>&lt;h1&gt;</code> to <code>&lt;h6&gt;</code>, with an <code>id</code> when asked', '<code>&lt;h1&gt;</code> a <code>&lt;h6&gt;</code>, com <code>id</code> quando pedido')],
        [l('Emphasis, strong, both, strikethrough', 'Ênfase, negrito, os dois, tachado'), '<code>&lt;em&gt;</code>, <code>&lt;strong&gt;</code>, <code>&lt;del&gt;</code>'],
        [l('Inline, fenced (backticks or tildes) and indented code', 'Código inline, em cerca (crases ou tils) e indentado'), l('<code>&lt;pre data-language data-title&gt;</code> when the fence names a language or a <code>title</code>', '<code>&lt;pre data-language data-title&gt;</code> quando a cerca diz a linguagem ou um <code>title</code>')],
        [l('Links, reference links, <code>&lt;https://...&gt;</code>, bare URLs and <code>www.</code>', 'Links, links por referência, <code>&lt;https://...&gt;</code>, URLs soltas e <code>www.</code>'), l('<code>&lt;a&gt;</code> with a checked <code>href</code>', '<code>&lt;a&gt;</code> com <code>href</code> conferido')],
        [l('Images', 'Imagens'), l('<code>&lt;img loading="lazy" decoding="async"&gt;</code>', '<code>&lt;img loading="lazy" decoding="async"&gt;</code>')],
        [l('Nested, loose and ordered lists (with a start number), task lists', 'Listas aninhadas, soltas e numeradas (com número inicial), listas de tarefas'), l('<code>&lt;ol start&gt;</code>, disabled checkboxes', '<code>&lt;ol start&gt;</code>, checkboxes desabilitados')],
        [l('Tables with per-column alignment', 'Tabelas com alinhamento por coluna'), '<code>&lt;table&gt;</code>, <code>align</code>'],
        [l('Footnotes', 'Notas de rodapé'), l('Numbered in order of use, with links back to each reference', 'Numeradas na ordem de uso, com links de volta para cada referência')],
        [l('Blockquotes, rules, hard breaks, escapes, entities', 'Citações, linhas, quebras, escapes, entidades'), '<code>&lt;blockquote&gt;</code>, <code>&lt;hr&gt;</code>, <code>&lt;br&gt;</code>'],
        [l('HTML comments', 'Comentários HTML'), l('Dropped', 'Removidos')],
      ],
    ),
  ),
  section(
    l('Options', 'Opções'),
    table(
      l('Options', 'Opções'),
      [l('Option', 'Opção'), l('Default', 'Padrão'), l('What it does', 'O que faz')],
      [
        ['<code>html</code>', '<code>[]</code>', l('Raw HTML elements the text may use, such as <code>[\'details\', \'summary\', \'kbd\']</code>. Everything else is escaped.', 'Elementos HTML crus que o texto pode usar, como <code>[\'details\', \'summary\', \'kbd\']</code>. O resto é escapado.')],
        ['<code>slugs</code>', '<code>\'tupik\'</code>', l('<code>\'tupik\'</code>: ASCII ids, repeats as <code>-2</code>. <code>\'github\'</code>: the ids of GitHub, Astro and rehype-slug, so old links keep working.', '<code>\'tupik\'</code>: ids ASCII, repetição vira <code>-2</code>. <code>\'github\'</code>: os ids do GitHub, do Astro e do rehype-slug, então links antigos continuam valendo.')],
        ['<code>highlight</code>', '<code>false</code>', l('Colors fenced code in Rust, TypeScript, JavaScript, Bash, TOML, YAML, JSON, HTML, CSS, Python, Go and SQL with <code>tok-*</code> classes, which <code>@tupik/ui</code> styles. Also on its own: <code>highlight(code, \'rust\')</code> from <code>@tupik/pages/highlight</code>.', 'Colore blocos de código em Rust, TypeScript, JavaScript, Bash, TOML, YAML, JSON, HTML, CSS, Python, Go e SQL com classes <code>tok-*</code>, que o <code>@tupik/ui</code> estiliza. Também sozinho: <code>highlight(code, \'rust\')</code> do <code>@tupik/pages/highlight</code>.')],
        ['<code>headingIds</code>', l('<code>false</code>; <code>true</code> in <code>renderMarkdownWithToc</code> and collections', '<code>false</code>; <code>true</code> no <code>renderMarkdownWithToc</code> e nas coleções'), l('Writes the <code>id</code> on each heading for in-page anchors.', 'Grava o <code>id</code> em cada título para âncoras na página.')],
      ],
    ),
  ),
  section(
    l('Safe on any input', 'Seguro com qualquer entrada'),
    list(
      l(
        'Raw HTML is escaped. An element in <code>html</code> is rebuilt with safe attributes only (<code>class</code>, <code>title</code>, <code>lang</code>, <code>dir</code>, <code>open</code> on <code>details</code>); one left open is closed and a stray closing tag is dropped.',
        'HTML cru é escapado. Um elemento em <code>html</code> é remontado só com atributos seguros (<code>class</code>, <code>title</code>, <code>lang</code>, <code>dir</code>, <code>open</code> no <code>details</code>); um que fica aberto é fechado e uma tag de fechamento solta é descartada.',
      ),
      l(
        'Elements that run code or load content (<code>script</code>, <code>iframe</code>, <code>style</code>, <code>img</code>, <code>a</code>, forms, <code>svg</code>) cannot be allowed: the option throws, so a typo never opens a hole.',
        'Elementos que rodam código ou carregam conteúdo (<code>script</code>, <code>iframe</code>, <code>style</code>, <code>img</code>, <code>a</code>, formulários, <code>svg</code>) não podem ser liberados: a opção gera erro, então um engano nunca abre uma brecha.',
      ),
      l(
        'Links and images accept only http, https, mailto, anchors and relative paths, checked after escapes and entities are undone, as the browser will read them. <code>javascript:</code> and <code>//other.site</code> leave only the text.',
        'Links e imagens aceitam só http, https, mailto, âncoras e caminhos relativos, conferidos depois de desfazer escapes e entidades, como o navegador vai ler. <code>javascript:</code> e <code>//outro.site</code> deixam só o texto.',
      ),
      l(
        'Every scan is linear in the input and nesting stops at 32 levels. Hostile inputs (runs of <code>**</code>, <code>[</code>, <code>&lt;!--</code>, 20,000 equal headings, 500 nested lists) each render in under half a second in the test suite.',
        'Toda leitura é linear no tamanho da entrada e o aninhamento para em 32 níveis. Entradas hostis (sequências de <code>**</code>, <code>[</code>, <code>&lt;!--</code>, 20.000 títulos iguais, 500 listas aninhadas) renderizam cada uma em menos de meio segundo na suíte de testes.',
      ),
    ),
  ),
  section(
    l('Where it differs from CommonMark', 'Onde difere do CommonMark'),
    list(
      l('Bullets <code>-</code>, <code>*</code> and <code>+</code> stay in one list, and so do <code>1.</code> and <code>1)</code>: a mixed list written by hand is not split in two.', 'Marcadores <code>-</code>, <code>*</code> e <code>+</code> ficam na mesma lista, assim como <code>1.</code> e <code>1)</code>: uma lista misturada escrita à mão não se parte em duas.'),
      l('Raw HTML outside <code>html</code> is shown as text instead of passed through, and comments are dropped.', 'HTML cru fora de <code>html</code> aparece como texto em vez de passar, e comentários são removidos.'),
      l('Named entities cover the ones documents use (accents, quotes, dashes, arrows, symbols); a rare name stays as written. Numeric entities all work.', 'Entidades nomeadas cobrem as que documentos usam (acentos, aspas, travessões, setas, símbolos); um nome raro fica como foi escrito. Entidades numéricas funcionam todas.'),
    ),
  ),
];
