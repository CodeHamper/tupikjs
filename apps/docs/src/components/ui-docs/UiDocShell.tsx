import type { ComponentChildren } from 'preact';
import { uiDocMdHref, uiDocs, uiGroups, type UiDocPage } from '@site-data/ui';
import { UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { T } from '../shell/T.js';
import { UiDocToc } from './UiDocToc.js';
import { UiNav, type NavGroup } from './UiNav.js';
import { UiPager } from './UiPager.js';

const GROUPS: readonly NavGroup[] = uiGroups
  .map((group) => ({ ...group, pages: uiDocs.filter((doc) => doc.group === group.id) }))
  .filter((group) => group.pages.length > 0);

export interface UiDocShellProps {
  readonly page: UiDocPage;
  readonly children?: ComponentChildren;
}

/** Documentation shell: sidebar, mobile drawer, article header, pager and table of contents. */
export function UiDocShell({ page, children }: UiDocShellProps) {
  const position = uiDocs.findIndex((doc) => doc.slug === page.slug);
  const previous = position > 0 ? uiDocs[position - 1] : undefined;
  const next = position >= 0 && position < uiDocs.length - 1 ? uiDocs[position + 1] : undefined;
  const group = uiGroups.find((entry) => entry.id === page.group);
  return (
    <>
      <div class="container container-wide doc-layout">
        <aside class="doc-sidebar" data-nav-scroll aria-label="Documentation" data-aria-en="Documentation" data-aria-pt="Documentação">
          <UiNav groups={GROUPS} active={page.slug} />
        </aside>

        <div class="doc-main">
          <details class="doc-drawer">
            <summary class="btn btn-sm">
              <T en="Documentation menu" pt="Menu da documentação" />
            </summary>
            <nav
              class="doc-drawer-panel"
              data-nav-scroll
              aria-label="Documentation"
              data-aria-en="Documentation"
              data-aria-pt="Documentação"
            >
              <UiNav groups={GROUPS} active={page.slug} />
            </nav>
          </details>

          <article
            class="doc-article"
            data-pagefind-body
            data-pagefind-meta="title[data-title-en]"
            data-title-en={page.title.en}
            data-title-pt={page.title.pt}
          >
            <header class="doc-header">
              <nav aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-pt="Trilha" data-pagefind-ignore>
                <ol class="breadcrumb">
                  <li>
                    <a href="/ui/">Tupik UI</a>
                  </li>
                  {group && (
                    <li>
                      {group.id === 'components' ? (
                        <a href={UI_CATALOG_PATH}>
                          <T en={group.title.en} pt={group.title.pt} />
                        </a>
                      ) : (
                        <T en={group.title.en} pt={group.title.pt} />
                      )}
                    </li>
                  )}
                </ol>
              </nav>
              <h1 class="headline">
                <T en={page.title.en} pt={page.title.pt} />
              </h1>
              <p class="lead">
                <T en={page.description.en} pt={page.description.pt} />
              </p>
              <div class="cluster" data-pagefind-ignore>
                <button
                  class="btn btn-sm"
                  type="button"
                  data-copy-md={uiDocMdHref(page.slug)}
                  data-copy-md-pt={uiDocMdHref(page.slug, 'pt-BR')}
                >
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="8" y="8" width="12" height="12" rx="2" />
                    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
                  </svg>
                  <T en="Copy as Markdown" pt="Copiar como Markdown" />
                </button>
                <a class="btn btn-ghost btn-sm" href={uiDocMdHref(page.slug)} lang="en">
                  View .md
                </a>
                <a class="btn btn-ghost btn-sm" href={uiDocMdHref(page.slug, 'pt-BR')} lang="pt-BR">
                  Ver .md
                </a>
              </div>
            </header>
            {children}
          </article>

          <UiPager previous={previous} next={next} />
        </div>

        <UiDocToc sections={page.sections} />
      </div>
    </>
  );
}
