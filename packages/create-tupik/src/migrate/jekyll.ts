import { MIGRATION_GUIDE } from '../agent-files.js';
import type { PagesTheme } from '../pages-starter/index.js';
import { todo } from './todo.js';

/** The playbook of `--from jekyll`: what each Jekyll concept becomes in Tupik Pages, and the work as checkboxes. */
export function jekyllPlaybook(theme: PagesTheme): string {
  return `# Migrating from Jekyll to Tupik Pages

This project is the Tupik Pages starter (\`${theme}\` theme) with this playbook. It runs as it is: \`npm install\` and
\`npm run dev\` show the starter, and you replace its content and pages with yours, one part at a time.

\`create-tupik\` did not read your Jekyll project and converts no template: nothing here was generated from your files.
The posts move with small edits. Liquid, in \`_layouts\`, in \`_includes\` and inside the posts, is rewritten by hand: Tupik
Pages has no template language, only Preact components (\`.tsx\`). Every line that starts with \`TODO(migration)\` is a
decision or a piece of work for you; tick it when it is done and delete this file at the end.

The mapping tables for every source, with the reasons, are at ${MIGRATION_GUIDE}

## 0. Before you move anything

${todo('Keep the Jekyll site deployed until the last step. Work in this project next to it.')}
${todo('Build it once with `JEKYLL_ENV=production bundle exec jekyll build` and save `_site/sitemap.xml`, or the list of the HTML files of `_site`, as the golden list of addresses.')}
${todo('Save the built HTML of one page of each kind (home, a post, a category, `404.html`) to compare against.')}
${todo('Read `permalink` in `_config.yml` and choose the address of the posts now: section 2 depends on it.')}

Port **one part per pull request** (the posts, then the pages, then each collection) and check it against the golden
list before the next one.

## 1. Posts, drafts and collections

Jekyll takes the date and the slug of a post from its file name. A Tupik collection takes the slug from the \`slug\`
option and every other value, the date included, from the front matter.

| Jekyll | Tupik Pages |
| --- | --- |
| \`_posts/2024-01-31-hello.md\` | \`src/content/posts/2024-01-31-hello.md\`, with a \`slug\` function that drops the date (below) |
| The date in the file name | A \`date\` field in the front matter: \`posts.all()\` sorts by it, and nothing reads it from the name |
| \`date: 2024-01-31 10:00:00 -0300\` | \`2024-01-31\`, or ISO 8601 (\`2024-01-31T10:00:00-03:00\`). Entries sort as text, so use one format in every post |
| \`_drafts/\`, \`published: false\` | \`draft: true\`: left out by the collection unless \`drafts: true\` |
| A post with a date in the future | Published at once. Jekyll hid it (\`future: false\`); filter it in the function that lists the posts, or keep it as a draft |
| \`layout: post\` | Nothing: the page file chooses its layout. Remove the field, or leave it undeclared with \`unknownFields: 'strip'\` |
| \`categories: news tech\`, \`tags: a b\` | YAML lists: \`tags: [a, b]\`. A string with spaces is not split |
| \`defaults:\` in \`_config.yml\` | Schema defaults: \`s.string().default('ana')\` |
| \`excerpt\`, \`excerpt_separator\` | A \`description\` field |
| \`collections:\` and \`_recipes/*.md\` | One \`defineCollection\` per collection, in \`src/content\` |
| \`_data/navigation.yml\`, \`_data/authors.json\` | \`defineData({ schema, files })\` from \`@tupik/pages/content\`, YAML loaded with \`query: '?raw'\`. Convert CSV and TSV first |
| \`site.posts\`, \`site.recipes\`, \`site.data.authors\` | \`posts.all()\`, \`recipes.all()\`, \`authors.get('authors')?.data\` |

\`\`\`ts
export const posts = defineCollection({
  schema,
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
  slug: (file) => file.replace(/^.*\\/\\d{4}-\\d{2}-\\d{2}-/, '').replace(/\\.md$/, ''), // 2024-01-31-hello.md -> hello
  markdown: { slugs: 'github' }, // the closest to the heading ids of kramdown
});
\`\`\`

${todo('Copy `_posts` to `src/content/posts/`, rename `.markdown` files to `.md` and delete the starter content.')}
${todo('Write the date of each file name into its front matter with a short script. Two posts with one slug on different days need the date in the slug.')}
${todo('Write the schema from the fields the posts really use, and turn `tags` and `categories` with spaces into lists.')}
${todo('Move `_drafts` in with `draft: true`, and decide what happens to posts dated in the future.')}
${todo('Move each entry of `collections:` to its own `defineCollection`, and each `_data` file to `defineData`.')}

## 2. Permalinks and routes

In Jekyll the address comes from \`permalink\`; here it is the path of the file in \`src/pages\`. Choose the row that
matches your \`_config.yml\`:

| Jekyll \`permalink\` | Address | Tupik Pages |
| --- | --- | --- |
| \`date\` (the default) | \`/news/2024/01/31/hello.html\` | \`src/pages/[category]/[year]/[month]/[day]/[slug].html.tsx\`, without \`[category]\` when posts have none |
| \`pretty\` | \`/news/2024/01/31/hello/\` | The same folders with \`[slug].tsx\`, and \`trailingSlash: 'always'\` |
| \`none\` | \`/news/hello.html\` | \`src/pages/[category]/[slug].html.tsx\` |
| \`/blog/:title/\` | \`/blog/hello/\` | \`src/pages/blog/[slug].tsx\`, and \`trailingSlash: 'always'\` |
| \`/blog/:title\` | \`/blog/hello\` | \`src/pages/blog/[slug].tsx\` |

An address that ends in \`.html\` works, but the build leaves files with an extension out of \`sitemap.xml\`. If you can
change addresses, move the posts to \`/posts/hello\` and declare one redirect per post.

\`[category]\` is one segment. Jekyll writes every category in the address, so a post with \`categories: [news, tech]\` is at
\`/news/tech/2024/01/31/hello.html\`, where that file does not answer, and a second set of folders with one more level fails at
startup because its parameters have other names. If any post has more than one category, serve all of them from
\`src/pages/[...path].tsx\`, with the \`prerender\` below and a \`load\` that finds the post whose address is \`ctx.params.path\`.

| Jekyll | Tupik Pages |
| --- | --- |
| \`index.html\`, \`about.md\` in the root | \`src/pages/index.tsx\`, \`src/pages/about.tsx\` |
| \`_pages/*.md\` with \`include: [_pages]\` | One \`.tsx\` per page, or a \`pages\` collection served by one route with \`prerender\` |
| \`permalink:\` in the front matter of a page | The path of its file in \`src/pages\` |
| \`404.html\` | \`src/pages/_404.tsx\`; the build writes \`404.html\` |
| \`redirect_from:\` (jekyll-redirect-from) | \`createPages({ redirects: { '/old/': '/new' } })\`, a 308. With \`trailingSlash: 'always'\` the new address is \`'/new/'\` |
| \`redirect_to:\` | The same option, with an \`https://\` address when it leaves the site |

\`\`\`ts
// src/pages/[year]/[month]/[day]/[slug].html.tsx
prerender: () => posts.all().map(({ slug, data }) => {
  const [year = '', month = '', day = ''] = data.date.slice(0, 10).split('-');
  return { year, month, day, slug };
}),
\`\`\`

\`\`\`ts
// src/pages/[...path].tsx
prerender: () => posts.all().map(({ slug, data }) => {
  const categories = data.categories.map((name) => name.toLowerCase()); // as Jekyll did
  return { path: [...categories, ...data.date.slice(0, 10).split('-'), slug + '.html'].join('/') };
}),
\`\`\`

${todo('Create the post route for your permalink style, with `access: \'public\'` and `prerender`, and answer `notFound()` when the date in the address is not the date of the post.')}
${todo('Check the posts with a dot in the name, such as `2024-03-01-release-1.2.md`, unless your addresses end in `.html`. Tupik Pages takes `/blog/release-1.2/` for a file with an extension, not for a page, and with `trailingSlash: \'always\'` its prerender stops with a 404. Add `.replaceAll(\'.\', \'-\')` to the end of the `slug` function and declare the old address: `redirects: { \'/blog/release-1.2/\': \'/blog/release-1-2/\', \'/blog/release-1.2\': \'/blog/release-1-2/\' }`. The second key is the address without the final `/`, which no rule completes when the last segment has a dot.')}
${todo('Count the categories of each post: with two or more in any of them, use the `[...path].tsx` route.')}
${todo('Pages without a `permalink` answered at `/about.html`. Keep that with `about.html.tsx`, or move to `/about` and declare the redirect.')}
${todo('Collect every `redirect_from` into `redirects`. Each one is a plain path: `/old` and `/old/` are two entries. With `trailingSlash: \'always\'` end the new address in `/` too, or it redirects twice.')}
${todo('Parameters at the same level of the address must share one name: `[year]/...` and `[slug].tsx` in one folder fail at startup.')}

## 3. Layouts, includes and Liquid

| Jekyll | Tupik Pages |
| --- | --- |
| \`_layouts/default.html\` with \`{{ content }}\` | \`src/components/Layout.tsx\` with \`children\`, or \`_layout.tsx\` with \`defineLayout\` for a whole folder |
| \`_layouts/post.html\` with \`layout: default\` | The component of the post page, which renders inside \`Layout\` |
| \`{% include card.html title="x" %}\` | \`<Card title="x" />\`, a component in \`src/components\` |
| \`{% for post in site.posts limit:5 %}\` | \`posts.all().slice(0, 5).map((post) => ...)\` |
| \`{% if page.image %}\`, \`{% assign %}\` | JSX and \`const\` |
| \`{{ page.title }}\`, \`{{ site.title }}\` | A field of the page props; a constant in \`src/config.ts\` |
| \`{{ page.date \\| date: "%b %-d, %Y" }}\` | \`toLocaleDateString\` with a fixed \`timeZone\`, so the build machine does not change the day |
| \`{{ content \\| strip_html \\| truncatewords: 30 }}\` | The \`description\` field |
| \`{{ page.previous.url }}\`, \`{{ page.next.url }}\` | The neighbours of the entry in \`posts.all()\` |
| \`{{ "/a.png" \\| relative_url }}\`, \`absolute_url\` | The path itself, or the origin constant of \`src/config.ts\` plus the path |
| A theme gem (\`theme: minima\`) | The starter design. \`bundle info --path minima\` shows the files to port if you keep the old look |
| Your own \`_plugins/*.rb\` | A function in \`src/lib\`. Ruby does not run here |

${todo('Port `_layouts/default.html` first (`<head>`, header, footer), then the post layout, then the includes they use.')}
${todo('Replace each `{{ site.x }}` with a constant of `src/config.ts`, and each include parameter with a typed prop.')}
${todo('Copy the theme gem templates you override or depend on before you port them: they are not in your repository.')}

## 4. Liquid and kramdown inside the posts

The collection reads plain Markdown, so Liquid tags and kramdown extensions in a post are printed as text. Find them
with \`grep -rnE '\\{%|\\{\\{|\\{:' src/content\`.

| In the post | Replace it with |
| --- | --- |
| \`{% highlight ruby %} ... {% endhighlight %}\` | A fenced block with the language. \`markdown: { highlight: true }\` colors the languages it knows; for Ruby and others use your own \`render\` |
| \`{% post_url 2024-01-31-hello %}\`, \`{% link about.md %}\` | The address of the page. \`tupikPages({ checkLinks: true })\` fails the build on a broken one |
| \`{{ site.baseurl }}/assets/a.png\` | \`/assets/a.png\` |
| \`{% raw %} ... {% endraw %}\` | Its content: nothing is interpreted, so nothing has to be escaped |
| \`{% include video.html id="x" %}\` | A component in an \`.mdx\` file (\`@mdx-js/rollup\` in \`vite.config.ts\`; the entry exposes \`Content\`) |
| \`{: .lead }\`, \`{: width="600" }\` | An element allowed in \`markdown.html\` with a \`class\`, or the \`image\` option for sizes |
| \`* TOC\` with \`{:toc}\` | \`entry.toc\`, rendered by the page |
| \`$$ ... $$\` (math) | Your own \`render\` with a math plugin, such as \`remark-math\` |
| Raw HTML | Escaped unless \`markdown.html\` lists the element. \`iframe\`, \`img\` and \`a\` cannot be listed: use Markdown or \`.mdx\` |

${todo('Replace the Liquid tags of the posts by search and replace, one kind at a time.')}
${todo('Remove the kramdown attribute lists, or turn the ones that matter into allowed HTML.')}
${todo('Compare the HTML and the heading ids of a few long posts with the saved pages, and run the `grep` again: nothing may be left.')}

## 5. Lists, categories and pagination

| Jekyll | Tupik Pages |
| --- | --- |
| \`index.html\` with \`paginator.posts\` (jekyll-paginate) | \`src/pages/index.tsx\` with the first page of \`posts.all()\` |
| \`/page2/\` (\`paginate_path\`) | \`src/pages/page[num].tsx\` keeps the address. It cannot be in the same folder as a parameter with another name, such as \`[year]\` or \`[category]\`: there, use \`src/pages/page/[num].tsx\` and declare one redirect per page, straight to the final address: \`'/page2/': '/page/2/'\` with \`trailingSlash: 'always'\`, \`'/page2/': '/page/2'\` without it. The other form redirects twice |
| \`site.categories\`, \`site.tags\` | The distinct values of the field over \`posts.all()\` |
| \`/category/news/\` (jekyll-archives, or one file per category) | \`src/pages/category/[category].tsx\`, with one \`prerender\` entry per category |
| \`/2024/\` (archives by year) | A page with a parameter and one \`prerender\` entry per year |
| \`site.related_posts\` | Your own rule, such as the number of shared tags |

${todo('Write one page per kind of list that has public addresses, and turn category names into addresses with one function used by the links, by `prerender` and by `load`.')}
${todo('Delete the stub files that only existed to create a category page.')}

## 6. Styles, assets and images

| Jekyll | Tupik Pages |
| --- | --- |
| \`assets/css/main.scss\` with empty front matter, \`_sass/\` | The same files in \`src/styles/\`, imported in \`src/styles.ts\`, with \`sass\` in \`devDependencies\`. Remove the \`---\` lines from the \`.scss\` |
| \`assets/images\`, \`favicon.ico\`, \`CNAME\` | \`public/\`, copied to the root of the site as it is |
| \`assets/js/main.js\` | \`public/assets/js/main.js\` listed in \`head.scripts\`, or an \`island()\` when it draws interface |
| jekyll-minifier, jekyll-assets | The Vite build: minified files with a hash in the name |
| jekyll-picture-tag, resized copies | \`tupikImages({ widths, format })\` from \`@tupik/pages/images\` (needs \`sharp\`) and \`Image\` from \`@tupik/pages/image\` |

${todo('Copy `assets/` to `public/assets/` so the image addresses in the posts keep working. On Node.js the files under `/assets/` are sent as `immutable`, so give a file a new name when its content changes.')}
${todo('Move the Sass files to `src/styles/` and import the main one in `src/styles.ts`.')}
${todo('Add `tupikImages()` to `vite.config.ts`, and pass its sizes to the Markdown `image` option, if pages must not shift while images load.')}

## 7. Configuration, SEO and feed

| Jekyll | Tupik Pages |
| --- | --- |
| \`title\`, \`description\`, \`author\` in \`_config.yml\` | Constants in \`src/config.ts\`; \`title\` and \`head\` of \`createPages\` in \`src/site.ts\` |
| \`url\` | \`sitemap: { origin }\`, an \`https://\` origin with no path |
| \`baseurl: /repo\` | \`base: '/repo/'\` in \`vite.config.ts\` for the built files. Links in your markup and Markdown need the prefix too, so prefer a domain of its own |
| \`{% seo %}\` (jekyll-seo-tag) | \`title\` and \`head\` of each page: \`description\`, \`canonical\`, \`meta\` for Open Graph, \`jsonLd\` |
| jekyll-sitemap, \`sitemap: false\` | \`sitemap: { origin, lastmod, exclude }\` |
| \`/feed.xml\` (jekyll-feed, Atom) | A route at the same address with \`rssFeed\` from \`@tupik/pages/feed\` (RSS 2.0), listed in \`staticPaths\` |
| \`robots.txt\` | \`createPages({ robots: { rules } })\`, or the file in \`public/\` |
| \`JEKYLL_ENV\`, \`jekyll.environment\` | \`import.meta.env.PROD\` |

${todo('Serve the feed at `/feed.xml`, where subscribers have it: change the route, `staticPaths` and the `<link>` in `src/site.ts` together. The format changes from Atom to RSS, so readers may show recent posts once more.')}
${todo('Write the head that `{% seo %}` generated, and compare it with the saved pages.')}
${todo('Run the build with `tupikPages({ seo: true, checkLinks: true })` and fix what it lists.')}

## 8. Finish

${todo('Run the golden list against `npm run build && npm start`: every old address answers 200, or 308 to its new one.')}
${todo('Set `tupikPages({ target: \'static\' })` for a host of files: the build fails if a page is not prerendered, and `dist/client` is the whole site.')}
${todo('On GitHub Pages, publish `dist/client` from a workflow instead of the automatic Jekyll build. When you publish from a branch, add an empty `public/.nojekyll`: without it, names that start with `_` are dropped.')}
${todo('GitHub Pages does not read `_redirects` or `_headers`: keep a small HTML page with a refresh in `public/` for each old address, which is what jekyll-redirect-from wrote.')}
${todo('Switch the domain, keep the Jekyll deploy for a rollback, then remove it, the `Gemfile` and this file.')}
`;
}
