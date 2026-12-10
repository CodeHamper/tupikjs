import { l } from '../i18n';
import { code, list, p, section, type GuideSection } from '../guide-blocks';
import * as snippet from './pages-snippets';

/** Coleções Markdown, renderizador próprio e imagens do @tupik/pages, espelho do README. */

export const pagesContentSections: readonly GuideSection[] = [
  section(
    l('Content collections', 'Coleções de conteúdo'),
    code(snippet.contentSnippet, 'src/content/posts.ts'),
    p(
      'Each Markdown file is parsed once at startup: the frontmatter is validated by <code>schema</code> and cut to it like page props, so a <code>secret</code> field never leaves, and a bad file fails with its name. Entries with <code>draft: true</code> are left out unless <code>drafts</code> is on.',
      'Cada arquivo Markdown é lido uma vez na subida: o frontmatter é validado pelo <code>schema</code> e cortado a ele como as props de página, então um campo <code>secret</code> nunca sai, e um arquivo errado falha com o nome dele. Entradas com <code>draft: true</code> ficam de fora, a não ser com <code>drafts</code> ligado.',
    ),
    list(
      l(
        'The frontmatter is YAML 1.2 (core schema): nested maps and lists of objects reach <code>schema</code> as written, while <code>yes</code>, <code>no</code> and dates such as <code>2026-12-09</code> stay strings.',
        'O frontmatter é YAML 1.2 (schema core): mapas aninhados e listas de objetos chegam ao <code>schema</code> como escritos, enquanto <code>yes</code>, <code>no</code> e datas como <code>2026-12-09</code> continuam strings.',
      ),
      l(
        'Explicit tags, duplicate or non-string keys, <code>.inf</code>/<code>.nan</code> and more than 20 aliases are refused.',
        'Tags explícitas, chaves repetidas ou que não são string, <code>.inf</code>/<code>.nan</code> e mais de 20 aliases são recusados.',
      ),
      l(
        'A field the schema does not declare is cut silently by default. <code>unknownFields: \'error\'</code> throws at startup instead, naming the file and the field; the default is <code>\'error\'</code> in dev and <code>\'strip\'</code> otherwise, so pass it to fail the build too.',
        'Um campo que o schema não declara é cortado em silêncio por padrão. <code>unknownFields: \'error\'</code> gera erro na subida, com o nome do arquivo e do campo; o padrão é <code>\'error\'</code> no dev e <code>\'strip\'</code> fora dele, então passe a opção para falhar o build também.',
      ),
      l(
        '<code>body</code> is the Markdown as written, without the frontmatter, for a <code>.md</code> copy of the page or an <code>llms-full.txt</code>. It is raw text: escape it before putting it in HTML.',
        '<code>body</code> é o Markdown como foi escrito, sem o frontmatter, para uma cópia <code>.md</code> da página ou um <code>llms-full.txt</code>. É texto cru: escape antes de colocar no HTML.',
      ),
    ),
    code(snippet.imageSnippet, 'src/pages/index.tsx'),
    p(
      '<code>Image</code> requires <code>width</code> and <code>height</code>, so the page does not jump while it loads. It is lazy unless <code>priority</code>; with <code>widths</code> and a <code>loader</code> (<code>cloudflareImages</code>, <code>queryLoader</code> or yours) it writes a <code>srcset</code>.',
      'O <code>Image</code> exige <code>width</code> e <code>height</code>, então a página não pula enquanto carrega. É preguiçoso, a não ser com <code>priority</code>; com <code>widths</code> e um <code>loader</code> (<code>cloudflareImages</code>, <code>queryLoader</code> ou o seu) gera um <code>srcset</code>.',
    ),
  ),
  section(
    l('Markdown', 'Markdown'),
    p(
      'The built-in Markdown renderer needs no other package. It covers CommonMark and GFM: nested and task lists, tables with per-column alignment, strikethrough, footnotes, autolinks, hard breaks, fenced code with a language and a <code>title</code>, and lazy images. Its output is checked against micromark, the reference behind remark, and every scan runs in linear time.',
      'O renderizador Markdown embutido não precisa de outro pacote. Ele cobre CommonMark e GFM: listas aninhadas e de tarefas, tabelas com alinhamento por coluna, tachado, notas de rodapé, links automáticos, quebras de linha, blocos de código com linguagem e <code>title</code>, e imagens preguiçosas. A saída é conferida com o micromark, a referência por trás do remark, e toda leitura roda em tempo linear.',
    ),
    p(
      'Raw HTML is escaped unless <code>html</code> allows the element, such as <code>html: [\'details\', \'summary\']</code>: the tag is rebuilt with safe attributes, and elements that run code or load content cannot be allowed. Links and images accept only http, https, mailto, anchors and relative paths. <code>slugs: \'github\'</code> gives the heading ids of GitHub and Astro.',
      'HTML cru é escapado, a não ser que <code>html</code> libere o elemento, como <code>html: [\'details\', \'summary\']</code>: a tag é remontada com atributos seguros, e elementos que rodam código ou carregam conteúdo não podem ser liberados. Links e imagens aceitam apenas http, https, mailto, âncoras e caminhos relativos. <code>slugs: \'github\'</code> dá os ids de título do GitHub e do Astro.',
    ),
    code(
      `import { renderMarkdownWithToc } from '@tupik/pages/content';

const lesson = '## Exercise\\n\\n<details>\\n<summary>Answer</summary>\\n\\n\`let x = 5;\`\\n\\n</details>';
const { html, toc } = renderMarkdownWithToc(lesson, {
  html: ['details', 'summary'],
  slugs: 'github',
});`,
      'src/content.ts',
    ),
    p(
      'A collection always carries <code>toc</code>, and the same options are available as <code>markdown</code>. Tables use a header row plus a separator such as <code>| --- | :---: |</code>.',
      'Uma coleção sempre traz <code>toc</code>, e as mesmas opções ficam em <code>markdown</code>. Tabelas usam uma linha de cabeçalho mais um separador como <code>| --- | :---: |</code>.',
    ),
  ),
  section(
    l('Your own Markdown pipeline', 'Seu próprio pipeline de Markdown'),
    p(
      'A custom <code>render</code> replaces the built-in renderer, for example with remark and rehype. It receives the body and <code>{ slug, data }</code>, the validated frontmatter without <code>secret</code> fields, so a plugin can take its options from the entry:',
      'Um <code>render</code> próprio substitui o renderizador embutido, por exemplo com remark e rehype. Ele recebe o corpo e <code>{ slug, data }</code>, o frontmatter validado sem os campos <code>secret</code>, então um plugin pode tirar as opções da própria entrada:',
    ),
    code(snippet.renderSnippet, 'src/content/lessons.ts'),
    list(
      l(
        'It must be synchronous, since the collection is built while the module loads: use <code>processSync</code>.',
        'Ele precisa ser síncrono, porque a coleção é montada enquanto o módulo carrega: use <code>processSync</code>.',
      ),
      l(
        'Return a string (the <code>toc</code> stays empty) or <code>{ html, toc }</code> with the headings you collected.',
        'Devolva uma string (o <code>toc</code> fica vazio) ou <code>{ html, toc }</code> com os títulos que você coletou.',
      ),
      l(
        'The HTML is yours: sanitize it (for example with <code>rehype-sanitize</code>) when the content is not written only by you.',
        'O HTML passa a ser seu: sanitize (por exemplo com <code>rehype-sanitize</code>) quando o conteúdo não é escrito só por você.',
      ),
    ),
  ),
];
