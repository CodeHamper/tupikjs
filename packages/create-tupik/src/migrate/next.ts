import { MIGRATION_GUIDE } from '../agent-files.js';
import type { PagesTheme } from '../pages-starter/index.js';
import { todo } from './todo.js';

/** The playbook of `--from next`: what each Next.js concept becomes in Tupik Pages, and the work as checkboxes. */
export function nextPlaybook(theme: PagesTheme): string {
  return `# Migrating from Next.js to Tupik Pages

This project is the Tupik Pages starter (\`${theme}\` theme) with this playbook. It runs as it is: \`npm install\` and
\`npm run dev\` show the starter, and you replace its content and pages with yours, one route family at a time.

\`create-tupik\` did not read your Next.js project and converts no file: nothing here was generated from your code. The
JSX of a component moves almost as it is; what surrounds it (data, rendering mode, navigation) is rewritten by hand.
Every line that starts with \`TODO(migration)\` is a decision or a piece of work for you; tick it when it is done and
delete this file at the end.

The full guide, with the mapping tables and the reasons, is at ${MIGRATION_GUIDE}

## 0. Before you move anything

Tupik Pages renders a whole page on the server, once, and hydrates only islands. It has no React Server Components, no
streaming and no router in the browser. The part of a Next.js project that moves well is a site: marketing pages,
docs, a blog, forms. An application that lives in the client is better left where it is.

${todo('Mark each route as "moves", "moves with a rewrite" or "stays". Routes built on streaming, on parallel or intercepting routes, or on state kept between navigations stay.')}
${todo('Keep the Next.js site deployed until the last step. Routes that stay can keep running behind the same domain.')}
${todo('Save the route table that `next build` prints and the old `sitemap.xml` as the golden list, with the rendering mode of each route.')}
${todo('Save the HTML of one page of each kind (home, a dynamic page, a listing, a 404) to compare against.')}
${todo('Match the trailing slash: `trailingSlash: true` in `next.config` is `createPages({ trailingSlash: \'always\' })`; the default of both is without it.')}

Port **one route family per pull request** and check it against the golden list before the next one.

## 1. Routes

Both routers of Next.js map to the same folder, \`src/pages\`, where one file is one address.

| App Router | Pages Router | Tupik Pages |
| --- | --- | --- |
| \`app/page.tsx\` | \`pages/index.tsx\` | \`src/pages/index.tsx\` with \`export default definePage({ access: 'public', component })\` |
| \`app/about/page.tsx\` | \`pages/about.tsx\` | \`src/pages/about.tsx\` |
| \`app/blog/[slug]/page.tsx\` | \`pages/blog/[slug].tsx\` | \`src/pages/blog/[slug].tsx\` |
| \`app/docs/[...path]/page.tsx\` | \`pages/docs/[...path].tsx\` | \`src/pages/docs/[...path].tsx\`; \`ctx.params.path\` is one string (\`a/b\`), not an array |
| \`app/shop/[[...slug]]/page.tsx\` | \`pages/shop/[[...slug]].tsx\` | Two files: \`shop/index.tsx\` and \`shop/[...slug].tsx\` |
| \`app/(marketing)/\` | None | \`src/pages/(marketing)/\`, also left out of the address |
| \`app/_lib/\` | None | Any name that starts with \`_\` is not a route |
| \`app/layout.tsx\` | \`pages/_app.tsx\`, \`pages/_document.tsx\` | \`_layout.tsx\` with \`defineLayout\`; \`<html>\` and \`<head>\` come from \`createPages({ lang, htmlAttrs, head })\` |
| \`app/blog/layout.tsx\` | A layout set by the page | \`src/pages/blog/_layout.tsx\`, nested by folder |
| \`not-found.tsx\`, \`error.tsx\` | \`404.tsx\`, \`500.tsx\` | \`src/pages/_404.tsx\`, \`src/pages/_500.tsx\`, one of each for the site |
| \`loading.tsx\`, \`template.tsx\`, \`@slot\`, \`(.)photo\` | None | No equivalent |
| \`app/api/x/route.ts\` | \`pages/api/x.ts\` | A route of \`createModule()\`, in code and not by file (section 6) |

${todo('Create one file in `src/pages` per route that moves. Files next to a `page.tsx` that are not routes go to `src/components` or `src/lib`: here every file without `_` is a route.')}
${todo('Give every page an `access` rule. It is required: `\'public\'`, or `\'authenticated\'` with `authenticate` in `createApp`.')}
${todo('Move the root layout: attributes of `<html>` and shared tags to `createPages`, the visible part to a layout component.')}
${todo('Split each optional catch-all in two files.')}

## 2. Data and rendering mode

This is the decision that matters most. In Next.js the mode is inferred from what the code calls; here each page says
it. **With \`prerender\` the build writes a file; without it the page renders on each request.** Nothing is cached
unless you ask.

| Next.js | Tupik Pages |
| --- | --- |
| \`async\` Server Component that fetches | \`load: async (ctx) => data\`, and a \`props\` schema its result is cut to |
| \`getStaticProps\`, a static route | \`load\` with \`prerender: true\` |
| \`generateStaticParams\`, \`getStaticPaths\` | \`prerender: async () => [{ slug: 'a' }, ...]\`; the same objects, without the \`params\` key of \`getStaticPaths\` |
| \`getServerSideProps\`, \`dynamic = 'force-dynamic'\` | \`load\` without \`prerender\` |
| \`output: 'export'\` | \`tupikPages({ target: 'static' })\`: the build fails if a page has no \`prerender\` |
| \`revalidate = 60\` (ISR) | No regeneration in the server. Use \`prerender\` and build again when the content changes, or render on request with \`cache: { maxAge: 60, staleWhileRevalidate: 3600 }\` behind a CDN |
| \`revalidatePath\`, \`revalidateTag\` | A build started by the webhook of the CMS. \`tupikPages({ incremental: true })\` with \`prerenderKey\` skips the pages that did not change |
| \`fallback: 'blocking'\`, \`dynamicParams = true\` | An address that \`prerender\` did not list renders on request on Node.js and Workers. A static host answers 404 |
| \`dynamicParams = false\`, \`fallback: false\` | \`return notFound()\` from \`load\` for an unknown value |
| \`fetch(url, { cache, next })\`, \`unstable_cache\`, \`use cache\` | A plain \`fetch\`: there is no implicit cache |
| \`params\`, \`searchParams\` (promises since Next.js 15) | \`ctx.params\` and \`ctx.query\`, plain values |
| \`cookies()\`, \`headers()\` | \`ctx.cookie('name')\`, \`ctx.req.headers\` |
| \`redirect('/x')\`, \`notFound()\` | \`return ctx.redirect('/x')\`, \`return notFound()\` |
| \`<Suspense>\` around a slow part | Wait for it in \`load\` with \`Promise.all\`, or fetch it from an island |

A page that reads a cookie, a header or the query cannot be prerendered: the build has no request, so it would write
one visitor's version, or an empty one, for everyone.

\`\`\`tsx
export default definePage({
  access: 'public',
  props: s.object({ title: s.string(), html: s.string() }), // fields left out here never reach the HTML
  load: async (ctx) => (await findPost(ctx.params['slug'] ?? '')) ?? notFound(),
  prerender: async () => (await listPosts()).map((post) => ({ slug: post.slug })), // was generateStaticParams
  title: (post) => post.title, // was generateMetadata
  component: (post) => <article dangerouslySetInnerHTML={{ __html: post.html }} />,
});
\`\`\`

${todo('For each route write down its mode in Next.js (static, ISR, dynamic) and its mode here (`prerender`, or on request with or without `cache`).')}
${todo('Move the data code of each page to `load` and declare `props`. Data that a Server Component kept on the server by accident is now cut by the schema.')}
${todo('Decide who starts a build when the content changes, for every route that used ISR.')}
${todo('Set `cache` only on public pages whose HTML does not depend on cookies or headers.')}
${todo('Local Markdown (`gray-matter`, `next-mdx-remote`, Contentlayer) becomes `defineCollection` from `@tupik/pages/content`; `@next/mdx` becomes `@mdx-js/rollup` in `vite.config.ts`.')}

## 3. Components and islands

A component in a page renders on the server and ships no JavaScript, like a Server Component. A file with
\`'use client'\` is a candidate for an island, but only the ones with state, effects or events have to be.

| Next.js | Tupik Pages |
| --- | --- |
| Server Component | A Preact component; it cannot be \`async\`, so its data comes from \`load\` |
| \`'use client'\` | \`island('Counter', Counter)\` in \`src/islands/Counter.tsx\` |
| \`dynamic(() => import('./Map'), { ssr: false })\` | \`island('Map', Map, { hydrate: 'only' })\` |
| Children or functions passed to a client component | Not possible: island props are JSON. Put the markup around the island, or move the handler inside |
| A context provider around the whole app | Each island is its own root. Share state through a module that both islands import |
| \`next/link\` | \`<a href>\`, with \`prefetch: 'hover'\` in \`createPages\` |
| \`useRouter().push\`, \`usePathname\`, \`useSearchParams\` | \`location.assign\`, and values passed as props from \`load\`. Every navigation loads a page |
| \`import { useState } from 'react'\` | \`import { useState } from 'preact/hooks'\`, or \`tupikPages({ reactCompat: true })\` to keep React libraries |
| Server Actions, \`useActionState\`, \`next/form\` | \`action\` or \`actions\` of the page: a form post checked by the \`input\` schema, with the errors in the \`form\` prop |
| \`useOptimistic\`, a mutation from client code | A \`fetch\` to a route from an island, or \`@tupik/client\` |

${todo('List the files with `\'use client\'` and mark which ones need JavaScript in the browser. Render the rest as plain components.')}
${todo('Move the ones that need it to `src/islands`, as small as possible, with the `hydrate` option that fits (`load`, `idle`, `visible`, `media`, `only`).')}
${todo('Replace every `next/*` import: none of them runs here, not even with `reactCompat`.')}
${todo('Turn each Server Action into an `action` of the page that owns the form, and give it an `input` schema and an access rule.')}
${todo('Test each React library through `reactCompat`, and list it in `ssr.noExternal` for the Node.js build.')}

## 4. Metadata, sitemap and feed

| Next.js | Tupik Pages |
| --- | --- |
| \`export const metadata\`, \`generateMetadata\`, \`next/head\` | \`title\` and \`head\` of the page, fixed or a function of its props |
| \`title.template\` | A function of yours, such as \`pageTitle(title)\`: there is no template |
| \`metadataBase\` | Absolute addresses built from one origin constant (\`src/config.ts\`) |
| \`alternates.canonical\`, \`alternates.languages\` | \`head.canonical\`, \`head.alternates\` |
| \`openGraph\`, \`twitter\`, \`robots\` | \`head.meta\`: \`{ property: 'og:title', content }\`, \`{ name: 'robots', content: 'noindex' }\` |
| A \`<script type="application/ld+json">\` | \`head.jsonLd\` |
| \`opengraph-image.tsx\`, \`ImageResponse\` | A route that returns the PNG (\`satori\` and a rasterizer), listed in \`staticPaths\` |
| \`app/sitemap.ts\`, next-sitemap | \`createPages({ sitemap: { origin, lastmod, exclude } })\`: it lists the prerendered pages |
| \`app/robots.ts\` | \`createPages({ robots: { rules } })\` |
| \`app/favicon.ico\`, \`app/icon.png\` | Files in \`public/\`, declared in \`head.links\` |
| A route handler for \`feed.xml\` | A route with \`rssFeed\` from \`@tupik/pages/feed\`, listed in \`staticPaths\` |
| \`i18n\` of the Pages Router, \`app/[lang]/\` | \`createPages({ i18n: { locales, defaultLocale } })\`. Remove the \`[lang]\` folder: each page is served once per locale |

${todo('Write `title`, `description` and `canonical` for every page, and compare them with the saved HTML: nothing is merged from a parent but the tags of the layouts.')}
${todo('Addresses of pages rendered on request are not in the generated sitemap. Prerender them, or serve a sitemap of your own for them.')}
${todo('Run the build with `tupikPages({ seo: true, checkLinks: true })` and fix what it lists.')}

## 5. Images, fonts and styles

| Next.js | Tupik Pages |
| --- | --- |
| \`<Image src="/hero.png" width height />\` from \`next/image\` | \`<Image />\` from \`@tupik/pages/image\`; \`width\`, \`height\` and \`alt\` as before |
| \`import hero from './hero.png'\` with its size inferred | The file in \`public/\`, and its size from \`tupikImages()\` (\`@tupik/pages/images\`, needs \`sharp\`) |
| \`/_next/image\` resizing on request | No such server. \`tupikImages({ widths, format })\` writes the copies in the build, or a \`loader\` points at an image CDN |
| \`remotePatterns\`, a custom \`loader\` | A \`loader\`: \`cloudflareImages\`, \`queryLoader\` or your own |
| \`fill\`, \`placeholder="blur"\` | CSS: \`object-fit\` and a background color |
| \`next/font\` | Font files in \`public/\` (or a fontsource package), \`@font-face\` in your stylesheet, and a preload in \`head.links\` |
| \`app/globals.css\` | A stylesheet imported in \`src/styles.ts\` |
| CSS modules | They work through Vite. Import the file in \`src/styles.ts\` too when only a page uses it, so the client build writes it |
| Tailwind | \`@tailwindcss/vite\` in \`vite.config.ts\` |
| styled-jsx, styled-components, Emotion | Classes in a stylesheet: there is no hook to collect styles during the render |
| \`next/script\` | \`head.scripts\`: external scripts in \`createPages\`, files of the site in a page |

${todo('Move the images that were imported from code to `public/`, and check that nothing asks for `/_next/image`.')}
${todo('Host the fonts yourself, and compare the first paint with the old site: `next/font` also adjusted the fallback font.')}
${todo('Replace CSS-in-JS before you port the components that use it.')}

## 6. API routes, middleware, configuration

| Next.js | Tupik |
| --- | --- |
| \`export async function GET(request)\` in \`route.ts\` | \`createModule().get('/api/x', { access, handler })\`, with a schema for the input and the response |
| \`middleware.ts\` (\`proxy.ts\` since Next.js 16) | \`app.use(...)\` for every route, or \`module.use(...)\` before the routes of a module. \`session\`, \`csrf\`, \`rateLimit\` and \`cors\` come from \`@tupik/middleware\` |
| Sign-in checked in the middleware | \`access: 'authenticated'\` on each page, and \`authenticate\` in \`createApp\` |
| \`redirects()\` in \`next.config\` | \`createPages({ redirects })\`: plain paths, always 308 |
| \`redirects()\` with \`:slug\` or \`permanent: false\` | A page whose \`load\` returns \`ctx.redirect(url, 307)\`, or a rule of the host |
| \`rewrites()\` | A rule of the host or the proxy |
| \`headers()\` | \`createPages({ headers })\`: one list for every page |
| \`basePath\` | \`base\` in \`vite.config.ts\` for the built files; links in your markup need the prefix too |
| \`process.env.NEXT_PUBLIC_X\` | \`import.meta.env.NEXT_PUBLIC_X\`, with \`envPrefix: 'NEXT_PUBLIC_'\` in \`vite.config.ts\` |
| \`process.env.SECRET\` on the server | \`defineEnv({ ... })\` from \`@tupik/env\`, checked once at startup |
| \`instrumentation.ts\` | Code in \`src/node.ts\`, before the server starts |

A prerendered page is a file, and files are served before the app: no middleware runs for them. A page that needs a
check on each visit must not have \`prerender\`, and the build refuses one that is not \`access: 'public'\`.

${todo('Port each Route Handler with an `access` rule and schemas. The address stays the same, so the callers do not change.')}
${todo('Replace what the middleware protected with an `access` rule on each page, and test each one signed out.')}
${todo('Write out the `redirects()` that used patterns, or keep them as rules of the host.')}
${todo('Check that no secret has a name that starts with the public prefix, and declare the rest in `defineEnv`.')}

## 7. Finish

${todo('Run the golden list against `npm run build && npm start`: every old address answers 200, or a redirect to its new one.')}
${todo('Compare titles, canonical links and structured data of the saved pages with the new ones.')}
${todo('Search the project for `next/`, `NextResponse` and `\'use client\'`: nothing may be left.')}
${todo('Choose the deploy: `dist/client` on a static host (`target: \'static\'`), Node.js with `npm start`, or Cloudflare Workers (`target: \'workers\'`). There is no adapter for server rendering on Vercel.')}
${todo('Switch the domain, keep the Next.js deploy for a rollback, then remove it, its dependencies and this file.')}
`;
}
