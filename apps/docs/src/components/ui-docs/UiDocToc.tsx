import type { UiSection } from '@site-data/ui';
import { T } from '../shell/T.js';

export interface UiDocTocProps {
  readonly sections: readonly UiSection[];
}

/** Right-hand table of contents, shown only when the page has enough sections. */
export function UiDocToc({ sections }: UiDocTocProps) {
  if (sections.length <= 2) return null;
  return (
    <aside class="doc-toc" aria-label="On this page" data-aria-en="On this page" data-aria-pt="Nesta página">
      <p class="sidebar-label">
        <T en="On this page" pt="Nesta página" />
      </p>
      {sections.map((section) => (
        <a href={`#${section.id}`} key={section.id}>
          <T en={section.title.en} pt={section.title.pt} />
        </a>
      ))}
    </aside>
  );
}
