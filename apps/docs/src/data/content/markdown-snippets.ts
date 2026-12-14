/** Exemplos de código da página de Markdown, com comentários «en|pt». */

export const renderSnippet = `import { renderMarkdown, renderMarkdownWithToc } from '@tupik/pages/content';

renderMarkdown('# Hello *world*'); // «'<h1>Hello <em>world</em></h1>'|'<h1>Hello <em>world</em></h1>'»

const { html, toc } = renderMarkdownWithToc(lesson, {
  html: ['details', 'summary'], // «the only raw HTML the text may use|o único HTML cru que o texto pode usar»
  slugs: 'github', // «the same heading ids as GitHub and Astro|os mesmos ids de título do GitHub e do Astro»
  highlight: true, // «colors fenced code: rust, ts, bash, toml, json...|colore blocos de código: rust, ts, bash, toml, json...»
});
toc; // «[{ depth: 2, id: 'exercise', text: 'Exercise' }, ...]|[{ depth: 2, id: 'exercicio', text: 'Exercício' }, ...]»`;

export const collectionSnippet = `import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';

export const lessons = defineCollection({
  schema: s.object({ title: s.string(), order: s.number() }),
  files: import.meta.glob('./lessons/*.md', { eager: true, query: '?raw', import: 'default' }),
  markdown: { html: ['details', 'summary'], slugs: 'github', highlight: true },
});

lessons.all(); // «[{ slug, data, body, html, toc }], rendered once at startup|[{ slug, data, body, html, toc }], renderizado uma vez na subida»`;

export const beforeSnippet = `import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';

const schema = { ...defaultSchema, tagNames: [...(defaultSchema.tagNames ?? []), 'details', 'summary'] };
const html = String(
  unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, schema) // «forget it and raw HTML goes out as is|esqueça e o HTML cru sai como veio»
    .use(rehypeSlug)
    .use(rehypeStringify)
    .processSync(body),
);`;

export const afterSnippet = `import { renderMarkdown } from '@tupik/pages/content';

const html = renderMarkdown(body, { html: ['details', 'summary'], slugs: 'github', headingIds: true });`;

export const syntaxSnippet = `# Heading, or underlined with === / ---

**strong**, *emphasis*, ***both***, ~~strikethrough~~, \`code\`, \\*escaped\\*, &copy;

[link](/docs/ "title"), [reference][docs], <https://tupik.org>, www.tupik.org
![alt text](/cover.png)

- [x] task done
- [ ] task open
  1. nested, ordered

> quote

| Column | Right |
| ------ | ----: |
| a      |     1 |

\`\`\`ts title="src/app.ts"
const app = createApp();
\`\`\`

    indented code

A note.[^1]

[docs]: https://tupik.org/docs/
[^1]: The footnote.`;

export const transformSnippet = `import { renderMarkdown } from '@tupik/pages/content';

const html = renderMarkdown(body, {
  smartypants: { dashes: false }, // «quotes and ellipsis educated, -- kept as written|aspas e reticências educadas, -- mantido como está»
  transformInline: (source) => source.replace(/\\bTupik\\b/g, '[Tupik](/framework/)'), // «links every mention in prose; code spans never reach this|linka cada menção na prosa; código nunca chega aqui»
});`;

export const transformContextSnippet = `import { defineCollection } from '@tupik/pages/content';

const events = defineCollection({
  schema,
  files: import.meta.glob('./content/events/*.md', { query: '?raw', import: 'default', eager: true }),
  markdown: {
    transformInline: (source, { path, slug, heading, seen }) => {
      if (heading || slug === 'router' || seen.has('router')) return source; // «path is the file's key, e.g. ./content/events/x.md|path é a chave do arquivo, ex.: ./content/events/x.md»
      return source.replace(/\\brouter\\b/, (term) => (seen.add('router'), \`[\${term}](/terms/router)\`)); // «first mention only, never in headings|só a primeira menção, nunca em títulos»
    },
  },
});`;
