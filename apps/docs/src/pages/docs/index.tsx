import { definePage } from '@tupik/pages';
import { docSections, docs, docsIndexMeta } from '@site-data/docs';
import { l } from '@site-data/i18n';
import { VERSION } from '@site-data/site';
import { TerminalCard } from '../../components/guides/TerminalCard.js';
import { T } from '../../components/shell/T.js';
import { pageHead } from '../../lib/head.js';

/** A group with more pages than this spans the whole row and lays its cards out in columns. */
const WIDE_GROUP_MIN_PAGES = 9;

const GROUPS = [...docSections]
  .sort((a, b) => a.order - b.order)
  .map((section) => ({
    ...section,
    pages: docs.filter((page) => page.section === section.id).sort((a, b) => a.order - b.order),
  }))
  .filter((section) => section.pages.length > 0)
  .map((section) => ({ ...section, wide: section.pages.length >= WIDE_GROUP_MIN_PAGES }));

/** Terminal-style chapter number shown before each group (`01`, `02`, ...). */
function sectionNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

function DocsIndex() {
  return (
    <section class="docs-index" aria-labelledby="docs-title">
      <header class="docs-index__hero">
        <div class="docs-index__hero-text">
          <p class="docs-guide__eyebrow">$ ls docs/</p>
          <h1 id="docs-title">
            <T en={docsIndexMeta.title.en} pt={docsIndexMeta.title.pt} />
          </h1>
          <p class="docs-index__intro">
            <T
              en="Start with the quickstart and the security model. Recipes show whole features; each middleware and package has its own page."
              pt="Comece pelo quickstart e pelo modelo de segurança. As receitas mostram funcionalidades inteiras; cada middleware e pacote tem página própria."
            />
          </p>
        </div>
        <TerminalCard
          command="pnpm add @tupik/core @tupik/node"
          note={l(
            `Version ${VERSION} on npm. With npm: npm install @tupik/core @tupik/node.`,
            `Versão ${VERSION} no npm. Com npm: npm install @tupik/core @tupik/node.`,
          )}
        />
      </header>
      <nav
        class="docs-index__jump"
        aria-label="Documentation guides"
        data-aria-en="Documentation guides"
        data-aria-pt="Guias de documentação"
      >
        <ol>
          {GROUPS.map((group, index) => (
            <li key={group.id}>
              <a class="docs-index__jump-link" href={`#${group.id}`}>
                <span class="docs-index__num" aria-hidden="true">
                  {sectionNumber(index)}
                </span>
                <T en={group.title.en} pt={group.title.pt} />
                <span class="docs-index__count" aria-hidden="true">
                  {group.pages.length}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div class="docs-index__columns">
        {GROUPS.map((group) => (
          <section
            class="docs-index__group"
            data-docs-section={group.id}
            data-wide={group.wide ? '' : undefined}
            aria-labelledby={group.id}
            key={group.id}
          >
            <div class="docs-index__group-head">
              <h2 class="docs-index__group-title" id={group.id}>
                <T en={group.title.en} pt={group.title.pt} />
              </h2>
              <span class="docs-index__count" aria-hidden="true">
                {group.pages.length}
              </span>
            </div>
            <ul class="docs-index__items">
              {group.pages.map((page) => (
                <li class="docs-index__item" key={page.slug}>
                  <a href={`/docs/${page.slug}/`}>
                    <span class="docs-index__title">
                      <T en={page.title.en} pt={page.title.pt} />
                    </span>
                    <span class="docs-index__arrow" aria-hidden="true">
                      →
                    </span>
                  </a>
                  <p>
                    <T en={page.description.en} pt={page.description.pt} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p class="docs-index__back">
        <a href="/">
          ← <T en="Back to home" pt="Voltar à home" />
        </a>
      </p>
    </section>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: `${docsIndexMeta.title.en} · Tupik`,
  head: pageHead({
    title: l(`${docsIndexMeta.title.en} · Tupik`, `${docsIndexMeta.title.pt} · Tupik`),
    description: docsIndexMeta.description,
    path: '/docs/',
  }),
  component: DocsIndex,
});
