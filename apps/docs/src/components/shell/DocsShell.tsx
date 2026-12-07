import type { ComponentChildren } from 'preact';
import { T } from './T.js';
import { docSections, docs, type DocPage } from '@site-data/docs';

export interface DocsShellProps {
  readonly page: DocPage;
  readonly children: ComponentChildren;
  readonly toc?: ComponentChildren;
}

const SECTIONS = [...docSections].sort((a, b) => a.order - b.order);
const ORDERED = [...docs].sort((a, b) => {
  const delta = sectionOrder(a.section) - sectionOrder(b.section);
  return delta !== 0 ? delta : a.order - b.order;
});

function sectionOrder(id: DocPage['section']): number {
  return SECTIONS.find((section) => section.id === id)?.order ?? 0;
}

const SIDEBAR_SCRIPT = `(function(){var groups=document.querySelectorAll('.docs-sidebar .docs-nav__group');if(!groups.length)return;var desktop=window.matchMedia('(min-width: 56.0625rem)');function apply(){groups.forEach(function(g){if(desktop.matches)g.open=true;else if(!g.classList.contains('is-current'))g.open=false;});}apply();if(typeof desktop.addEventListener==='function')desktop.addEventListener('change',apply);})();`;

/** Documentation shell: sidebar, breadcrumb, content, pager and optional page TOC. */
export function DocsShell({ page, children, toc }: DocsShellProps) {
  const position = ORDERED.findIndex((doc) => doc.slug === page.slug);
  const previous = position > 0 ? ORDERED[position - 1] : undefined;
  const next = position >= 0 && position < ORDERED.length - 1 ? ORDERED[position + 1] : undefined;
  const currentSection = SECTIONS.find((section) => section.id === page.section);

  return (
    <div class="docs-shell">
      <nav class="docs-sidebar" aria-label="Documentation guides" data-aria-en="Documentation guides" data-aria-pt="Guias de documentação">
        <p class="docs-sidebar__title">~/docs</p>
        {SECTIONS.map((section) => {
          const pages = ORDERED.filter((doc) => doc.section === section.id);
          if (pages.length === 0) return null;
          return (
            <details
              class={`docs-nav__group${section.id === page.section ? ' is-current' : ''}`}
              data-docs-section={section.id}
              open={section.id === page.section}
              key={section.id}
            >
              <summary class="docs-nav__summary">
                <T en={section.title.en} pt={section.title.pt} />
              </summary>
              <ul>
                {pages.map((doc) => (
                  <li key={doc.slug}>
                    <a
                      href={`/docs/${doc.slug}/`}
                      class={doc.slug === page.slug ? 'is-current' : undefined}
                      aria-current={doc.slug === page.slug ? 'page' : undefined}
                    >
                      <T en={doc.title.en} pt={doc.title.pt} />
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
        <a class="docs-sidebar__index" href="/docs/">
          ← <T en="All guides" pt="Todos os guias" />
        </a>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </nav>

      <div class="docs-article">
        <nav class="docs-breadcrumb" aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-pt="Trilha">
          <ol>
            <li>
              <a href="/">
                <T en="Home" pt="Início" />
              </a>
            </li>
            <li>
              <a href="/docs/">
                <T en="Docs" pt="Docs" />
              </a>
            </li>
            {currentSection && (
              <li>
                <a href={`/docs/#${currentSection.id}`}>
                  <T en={currentSection.title.en} pt={currentSection.title.pt} />
                </a>
              </li>
            )}
            <li aria-current="page">
              <T en={page.title.en} pt={page.title.pt} />
            </li>
          </ol>
        </nav>
        {children}
        <nav class="docs-pager" aria-label="Guide navigation" data-aria-en="Guide navigation" data-aria-pt="Navegação entre guias">
          {previous && (
            <a class="docs-pager__link" rel="prev" href={`/docs/${previous.slug}/`}>
              <span class="docs-pager__dir">
                ← <T en="Previous" pt="Anterior" />
              </span>
              <span class="docs-pager__title">
                <T en={previous.title.en} pt={previous.title.pt} />
              </span>
            </a>
          )}
          {next && (
            <a class="docs-pager__link docs-pager__link--next" rel="next" href={`/docs/${next.slug}/`}>
              <span class="docs-pager__dir">
                <T en="Next" pt="Próximo" /> →
              </span>
              <span class="docs-pager__title">
                <T en={next.title.en} pt={next.title.pt} />
              </span>
            </a>
          )}
        </nav>
      </div>
      {toc}
    </div>
  );
}
