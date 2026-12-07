import type { UiDocPage } from '@site-data/ui';
import { uiDocHref } from '@site-data/ui';
import { T } from '../shell/T.js';

export interface UiPagerProps {
  readonly previous: UiDocPage | undefined;
  readonly next: UiDocPage | undefined;
}

/** Previous and next documentation pages. */
export function UiPager({ previous, next }: UiPagerProps) {
  return (
    <nav class="doc-pager" aria-label="Pagination" data-aria-en="Pagination" data-aria-pt="Páginas vizinhas">
      {previous ? (
        <a class="card card-interactive doc-pager-link" href={uiDocHref(previous.slug)}>
          <span class="text-xs text-subtle">
            <T en="Previous" pt="Anterior" />
          </span>
          <strong>
            <T en={previous.title.en} pt={previous.title.pt} />
          </strong>
        </a>
      ) : (
        <span />
      )}
      {next && (
        <a class="card card-interactive doc-pager-link text-right" href={uiDocHref(next.slug)}>
          <span class="text-xs text-subtle">
            <T en="Next" pt="Próxima" />
          </span>
          <strong>
            <T en={next.title.en} pt={next.title.pt} />
          </strong>
        </a>
      )}
    </nav>
  );
}
