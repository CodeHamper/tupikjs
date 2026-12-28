import { MIGRATION_GUIDE } from '../agent-files.js';
import type { PagesTheme } from '../pages-starter/index.js';
import { todo } from './todo.js';

/** The playbook of `--from hugo`: what each Hugo concept becomes in Tupik Pages, and the work as checkboxes. */
export function hugoPlaybook(theme: PagesTheme): string {
  return `# Migrating from Hugo to Tupik Pages

This project is the Tupik Pages starter (\`${theme}\` theme) with this playbook. It runs as it is: \`npm install\` and
\`npm run dev\` show the starter, and you replace its content and pages with yours, one section of the site at a time.

\`create-tupik\` did not read your Hugo project and converts no template: nothing here was generated from your files. The
Markdown moves almost as it is. The Go templates in \`layouts/\` are rewritten by hand as Preact components (\`.tsx\`).
Every line that starts with \`TODO(migration)\` is a decision or a piece of work for you; tick it when it is done and
delete this file at the end.

The mapping tables for every source, with the reasons, are at ${MIGRATION_GUIDE}

## 0. Before you move anything

${todo('Keep the Hugo site deployed until the last step. Work in this project next to it.')}
${todo('Save the public addresses as the golden list: the `permalink` column of `hugo list all`, plus `public/sitemap.xml` for the section and taxonomy pages. The command also lists what the site does not serve: leave out the rows with `draft` true or a `publishDate` in the future, which never had a public address, and decide which expired ones (`expiryDate` in the past) get a redirect.')}
${todo('Save the built HTML of one page of each kind from `public/` (home, a section, a post, a term, `404.html`) to compare against.')}
${todo('Set `createPages({ trailingSlash: \'always\' })` in `src/site.ts`: Hugo addresses end in `/` by default. With `uglyURLs` they end in `.html`; see section 2.')}

Port **one section per pull request** (\`content/posts\`, then \`content/docs\`, then the single pages) and check it
against the golden list before the next one.

## 1. Content and front matter

A Hugo section is a folder of \`content/\`. Here each section is a collection: one \`defineCollection\` call from
\`@tupik/pages/content\`, with a schema that says which front matter fields exist.

| Hugo | Tupik Pages |
| --- | --- |
| \`content/posts/my-post.md\` | \`src/content/posts/my-post.md\`, read by \`import.meta.glob('./posts/**/*.md', { eager: true, query: '?raw', import: 'default' })\` |
| Leaf bundle: \`my-post/index.md\` with its files | The same folder; the slug needs a function that drops \`/index\` (below) |
| Branch bundle: \`_index.md\` | Not an entry. Leave it out of the glob (\`'!./posts/**/_index.md'\`) and put its title and text in the page of the section |
| Front matter in TOML (\`+++\`) or JSON | YAML between \`---\` lines, the only format the collection reads. \`hugo convert toYAML --output ../content-yaml\` rewrites the whole site |
| \`title\`, \`date\`, \`description\`, \`tags\`, \`params.*\` | Fields of the schema: \`s.object({ ... })\` from \`@tupik/schema/builders\`, or Zod. Dates stay strings |
| \`draft: true\` | Left out by the collection, as in Hugo, unless \`drafts: true\` |
| \`publishDate\`, \`expiryDate\`, a \`date\` in the future | No equivalent: the entry is published. Filter it in the function that lists the entries, or keep it as \`draft: true\` |
| \`slug\`, \`url\` | Read by the \`slug\` function: \`slug: (file, data) => ...\` receives the front matter before the schema |
| \`weight\` | A number field, and a sort where the list is built: \`posts.all()\` sorts by \`date\`, newest first |
| \`cascade\`, \`archetypes/\` | Schema defaults (\`s.string().default('...')\`). Nothing is inherited from a parent folder |
| \`.Site.GetPage "/posts/x"\` | \`posts.get('x')\` |
| \`.Summary\` and \`<!--more-->\` | A \`description\` field. The comment is dropped from the HTML and splits nothing |
| \`.TableOfContents\`, \`.ReadingTime\`, \`.WordCount\` | \`entry.toc\`; the other two are counted from \`entry.body\` |
| \`data/*.yaml\`, \`data/*.json\` | \`defineData({ schema, files })\`, YAML loaded with \`query: '?raw'\`. Convert TOML and CSV first |

The collection of a section with leaf bundles:

\`\`\`ts
export const posts = defineCollection({
  schema,
  files: import.meta.glob(['./posts/**/*.md', '!./posts/**/_index.md'], { eager: true, query: '?raw', import: 'default' }),
  slug: (file) => file.replace(/^\\.\\/posts\\//, '').replace(/(\\/index)?\\.md$/, '').replace(/\\.(?=[^/]*$)/g, '-'), // my-post/index.md -> my-post
  markdown: { slugs: 'github' }, // the heading ids Goldmark gives by default
});
\`\`\`

The last \`replace\` changes the dots of the last segment only: \`release-1.2.md\` and \`release-1.2/index.md\` are both
\`release-1-2\`. The dot of a folder above it stays, so \`v1.2/install.md\` is \`v1.2/install\`, as in Hugo. Tupik Pages takes an
address whose last segment has a dot for a file with an extension and gives it no final \`/\`, so with
\`trailingSlash: 'always'\` the build asks for \`/posts/release-1.2\`, no route answers there, and the prerender stops with a
404. Hugo kept that dot: each of those addresses changes and needs a redirect. Remove that \`replace\` if your addresses
end in \`.html\`.

With translations next to the originals (\`other.md\` and \`other.pt.md\`), the glob above also reads \`other.pt.md\` as one more
post. Add \`'!./posts/**/*.pt.md'\` to its list, one pattern per language, and give each language a collection that takes
the language out of the slug:

\`\`\`ts
export const postsPt = defineCollection({
  schema,
  files: import.meta.glob(['./posts/**/*.pt.md', '!./posts/**/_index.pt.md'], { eager: true, query: '?raw', import: 'default' }),
  slug: (file) => file.replace(/^\\.\\/posts\\//, '').replace(/(\\/index)?\\.pt\\.md$/, '').replace(/\\.(?=[^/]*$)/g, '-'), // other.pt.md -> other
  markdown: { slugs: 'github' },
});
\`\`\`

${todo('Convert TOML and JSON front matter to YAML in a copy of the site, then copy each section to `src/content/<section>/` and delete the starter content.')}
${todo('Write one schema per section from the fields its files really use. `unknownFields: \'error\'` names every file with a field you forgot.')}
${todo('Decide what happens to posts with a future `date`, a `publishDate` or an `expiryDate`: Hugo hid them and the collection does not.')}
${todo('Hugo lowercases the addresses it takes from file names. Rename files with capitals, or lowercase them in the `slug` function.')}
${todo('List the files and folders with a dot in the name (`find src/content -name \'*.*.md\' -o -type d -name \'*.*\'`). Except for translations, the dot of a file or of a leaf bundle (a folder with an `index.md`) becomes `-` in the slug: declare the old address, `redirects: { \'/posts/release-1.2/\': \'/posts/release-1-2/\', \'/posts/release-1.2\': \'/posts/release-1-2/\' }`. The second key is the address without the final `/`, which no rule completes when the last segment has a dot. The pages inside any other folder keep its dot and need no redirect.')}
${todo('Look in that list for folders with an `_index.md`, or directly in `content/`: Hugo gave each one an address of its own, which ends in the dotted segment. Write the page of the section without the dot, `src/pages/posts/v1-2/index.tsx` for `posts/v1.2/_index.md`, and declare its old address too, with and without the final `/`: `redirects: { \'/posts/v1.2/\': \'/posts/v1-2/\', \'/posts/v1.2\': \'/posts/v1-2/\' }`. The pages inside stay at `/posts/v1.2/install/`.')}
${todo('On a site with translations, leave them out of the glob of the default language and check that no slug ends in a language code.')}
${todo('Compare the HTML of a few entries with the saved pages. Raw HTML is escaped, as Hugo omits it without `unsafe: true`; list the elements your content needs in `markdown.html`.')}

## 2. Templates and routes

Hugo picks a template by looking up the kind, type and section of a page. Tupik has no lookup: the path of the file in
\`src/pages\` is the route, and that file names the components it uses. Folder names of Hugo 0.146 or later are in parentheses.

| Hugo | Tupik Pages |
| --- | --- |
| \`layouts/index.html\` (\`layouts/home.html\`) | \`src/pages/index.tsx\` |
| \`layouts/_default/baseof.html\` (\`layouts/baseof.html\`) with \`block\` and \`define\` | \`src/components/Layout.tsx\` with \`children\`, or \`_layout.tsx\` with \`defineLayout\` for a whole folder |
| \`layouts/posts/single.html\` (\`page.html\`) | \`src/pages/posts/[slug].tsx\`; \`[...path].tsx\` when the section has subfolders |
| \`layouts/posts/list.html\` (\`section.html\`) | \`src/pages/posts/index.tsx\` |
| \`layouts/partials/\` (\`layouts/_partials/\`) | Preact components in \`src/components\`; the context passed with \`.\` or \`dict\` becomes props |
| \`partialCached\` | A plain component: a prerendered page runs once, in the build |
| \`{{ with }}\`, \`{{ range }}\`, \`{{ if }}\` | JSX: \`&&\`, \`.map()\`, a ternary |
| \`.Content \\| safeHTML\` | \`entry.html\` with \`dangerouslySetInnerHTML\` |
| \`.Params.x\`, \`.Site.Params.x\` | A field of the page props; a constant in \`src/config.ts\` |
| \`getJSON\`, \`resources.GetRemote\` | \`fetch\` in the \`load\` of the page, cut to its \`props\` schema |
| \`layouts/404.html\` | \`src/pages/_404.tsx\`; the build writes \`404.html\` |
| \`[permalinks]\` with dates, such as \`/:year/:month/:slug/\` | Folders with parameters: \`src/pages/[year]/[month]/[slug].tsx\` |
| \`uglyURLs: true\` | A literal suffix: \`src/pages/posts/[slug].html.tsx\` answers \`/posts/my-post.html\`. The build leaves addresses with an extension out of \`sitemap.xml\` |

Every page declares \`access: 'public'\` and \`prerender\`. A page with a parameter lists its values, as Hugo did by itself:

\`\`\`ts
prerender: () => posts.all().map((post) => ({ slug: post.slug })),
\`\`\`

${todo('List the templates in `layouts/` and in the theme, and write next to each one the file of `src/pages` or `src/components` that replaces it.')}
${todo('Port the base template first (`<head>`, header, footer), then one single page and one list.')}
${todo('Themes are templates too: a theme in `themes/` or from Hugo Modules is rewritten or replaced by the starter design, not installed.')}
${todo('Parameters at the same level of the address must share one name: `[year]/...` and `[slug].tsx` in one folder fail at startup.')}
${todo('Give every page `prerender`, and compare the paths the build writes with the golden list.')}

## 3. Lists, taxonomies and pagination

Hugo generates list pages for each section and each taxonomy. Here every list is a page you write over \`posts.all()\`.

| Hugo | Tupik Pages |
| --- | --- |
| \`.Site.RegularPages\`, \`where .Site.RegularPages "Section" "posts"\` | \`posts.all()\` of the collection of that section |
| \`.Pages.ByDate\`, \`.ByWeight\`, \`.GroupByDate\` | \`[...posts.all()].sort(...)\`, and a \`Map\` for the groups |
| \`[taxonomies]\`: \`tags\`, \`categories\`, your own | One array field each in the schema: \`s.array(s.string())\` |
| \`/tags/\` (\`taxonomy.html\`) | \`src/pages/tags/index.tsx\`, over the distinct values of the field |
| \`/tags/web-design/\` (\`term.html\`) | \`src/pages/tags/[tag].tsx\`, with one \`prerender\` entry per term |
| \`.Paginate\` and \`/posts/page/2/\` | \`src/pages/posts/page/[num].tsx\`, with \`prerender\` listing the pages after the first |
| \`.PrevInSection\`, \`.NextInSection\` | The neighbours of the entry in \`posts.all()\` |
| \`.Site.RegularPages.Related\` | Your own rule, such as the number of shared tags |
| \`[menus]\`, \`.Site.Menus.main\` | An array of links in \`src/config.ts\` |

${todo('Write one list page per section and per taxonomy that has public addresses, and move the text of each `_index.md` into it.')}
${todo('Turn terms into addresses the way Hugo did (`Web Design` is `/tags/web-design/`): one function used by the links, by `prerender` and by `load`.')}
${todo('Hugo keeps the dot of a term: `node.js` is at `/tags/node.js/`, a last segment with a dot as in section 1, and its prerender stops with a 404. Turn the dots into `-` in that function too, print the original term on the page, and declare the old address: `redirects: { \'/tags/node.js/\': \'/tags/node-js/\', \'/tags/node.js\': \'/tags/node-js/\' }`.')}
${todo('Keep `/page/N/` addresses if they are indexed, and redirect `/page/1/` to the first page as Hugo did.')}

## 4. Shortcodes and render hooks

A shortcode is not Markdown: \`{{< figure >}}\` left in a file is printed as text. Find them all with
\`grep -rnE '\\{\\{[<%]' src/content\` and choose per shortcode, not per page.

| Hugo | Tupik Pages |
| --- | --- |
| \`{{< figure src="a.png" alt="..." >}}\` | \`![...](/img/a.png "...")\` |
| \`{{< highlight go >}}\` | A fenced block with the language, and \`markdown: { highlight: true }\` for the languages it knows |
| \`{{< ref "post.md" >}}\`, \`relref\` | The address, such as \`/posts/post/\`. \`tupikPages({ checkLinks: true })\` fails the build on a broken one |
| \`{{< youtube id >}}\`, \`{{< gist >}}\`, embeds with an \`iframe\` | A component in an \`.mdx\` file: the Markdown renderer never lets an \`iframe\` through |
| Your own shortcodes in \`layouts/shortcodes/\` (\`layouts/_shortcodes/\`) | Preact components used from \`.mdx\` (\`@mdx-js/rollup\` in \`vite.config.ts\`; the entry exposes \`Content\`), or HTML of the elements allowed in \`markdown.html\` |
| Render hooks for links and images (\`_markup/render-link.html\`) | \`markdown: { linkAttributes, image }\` |
| Render hook for headings | \`slugs: 'github'\` for the ids, or your own \`render\` |

${todo('List the shortcodes in use with the number of files of each one, and write down its replacement.')}
${todo('Replace the simple ones with Markdown by search and replace, and rename to `.mdx` only the files that need a component.')}
${todo('Run the `grep` again at the end: no shortcode may be left in `src/content`.')}

## 5. Styles, scripts and images

| Hugo | Tupik Pages |
| --- | --- |
| \`static/\` | \`public/\`, copied to the root of the site as it is |
| \`assets/css/main.css\` with \`resources.Get\`, \`minify\`, \`fingerprint\` | A stylesheet imported in \`src/styles.ts\`: Vite minifies it and puts a hash in its name |
| \`css.Sass\` (\`toCSS\`) | The same \`.scss\` file imported there, with \`sass\` in \`devDependencies\` |
| \`js.Build\`, scripts in \`assets/js\` | A \`/file.js\` of \`public/\` listed in \`head.scripts\`, or an \`island()\` when it draws interface |
| \`.Resize\`, \`.Fill\`, \`srcset\` built in a partial | \`tupikImages({ widths, format })\` from \`@tupik/pages/images\` (needs \`sharp\`), and \`Image\` from \`@tupik/pages/image\`. Widths only: crop with another tool |
| Images inside a leaf bundle (\`![](cover.jpg)\`) | Files in \`public/\`. \`public/posts/my-post/cover.jpg\` keeps the relative reference and the old address working while pages end in \`/\` |

${todo('Copy `static/` to `public/`, and the images of the leaf bundles to `public/<section>/<slug>/`.')}
${todo('Import the stylesheets in `src/styles.ts` and remove the pipeline code (`resources.Get`, `fingerprint`) from the templates you port.')}
${todo('Give images `width` and `height`: `tupikImages()` in `vite.config.ts`, and `markdown: { image: ({ src }) => images[src] }` with paths that start at the root.')}

## 6. Configuration, redirects, SEO and feeds

The values of \`hugo.toml\` (or \`config.toml\`, \`config/_default/\`) go to two places: texts and links to \`src/config.ts\`,
behaviour to \`createPages\` in \`src/site.ts\`.

| Hugo | Tupik Pages |
| --- | --- |
| \`baseURL\` | \`sitemap: { origin }\`, an \`https://\` origin with no path |
| \`languageCode\`, \`title\`, \`[params]\` | \`lang\` and \`title\` of \`createPages\`; constants in \`src/config.ts\` |
| \`aliases\` in the front matter | \`createPages({ redirects: { '/old/': '/posts/new/' } })\`: a 308 instead of the HTML page with a refresh |
| \`[languages]\`, \`post.pt.md\` | \`createPages({ i18n: { locales, defaultLocale } })\`, and one collection per language, each without the files of the others (section 1) |
| \`i18n/*.toml\` and \`{{ i18n "key" }}\` | A typed object per locale, read with \`ctx.params.locale\` |
| \`sitemap.xml\` template, \`sitemap.disable\` | \`sitemap: { origin, lastmod, exclude }\` |
| \`enableRobotsTXT\`, \`layouts/robots.txt\` | \`createPages({ robots: { rules } })\` |
| Internal templates \`opengraph.html\`, \`schema.html\` | \`head\` of the page: \`description\`, \`canonical\`, \`meta\`, \`jsonLd\` |
| \`/index.xml\`, \`/posts/index.xml\` | A route with \`rssFeed\` from \`@tupik/pages/feed\`, listed in \`staticPaths\` |
| \`[outputs]\` with JSON (a search index) | A route of \`createModule()\` that returns the JSON, listed in \`staticPaths\` |

${todo('Collect every `aliases` entry into `redirects`. Each one is a plain path: there are no patterns, and `/old` and `/old/` are two entries. With `trailingSlash: \'always\'` end the new address in `/` too, or it redirects twice.')}
${todo('Keep the feed at `/index.xml`: subscribers have that address. Change the route, `staticPaths` and the `<link>` in `src/site.ts` together, and keep each `guid` equal to the old permalink.')}
${todo('Add the final `/` to the addresses the starter builds by hand (canonical links, feed items) when `trailingSlash` is `\'always\'`.')}
${todo('Run the build with `tupikPages({ seo: true, checkLinks: true })` and fix what it lists.')}

## 7. Finish

${todo('Run the golden list against `npm run build && npm start`: every old address answers 200, or 308 to its new one.')}
${todo('Compare titles, descriptions, canonical links and the feed of the saved pages with the new ones.')}
${todo('Change the deploy: `hugo` wrote `public/`; `npm run build` writes `dist/client`. With `tupikPages({ target: \'static\' })` that folder is the whole site.')}
${todo('Check that the host reads `_redirects` and `_headers`. GitHub Pages reads neither: keep a small HTML page with a refresh in `public/` for each old address there.')}
${todo('Switch the domain, keep the Hugo deploy for a rollback, then remove it and this file.')}
`;
}
