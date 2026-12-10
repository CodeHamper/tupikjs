import { Icon } from './Icon.js';

interface PaginationProps {
  readonly page: number;
  readonly pageCount: number;
  readonly onPage: (page: number) => void;
  readonly label: string;
}

/** Numbered pages with previous and next; the unavailable ends get aria-disabled. */
export function Pagination({ page, pageCount, onPage, label }: PaginationProps) {
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  const atStart = page <= 1;
  const atEnd = page >= pageCount;
  return (
    <nav aria-label={label}>
      <div class="pagination">
        <button class="page-link" type="button" aria-label="Previous page" aria-disabled={atStart} onClick={() => !atStart && onPage(page - 1)}>
          <Icon name="chevron-left" />
        </button>
        {pages.map((number) => (
          <button
            key={number}
            class="page-link"
            type="button"
            aria-label={`Page ${number}`}
            aria-current={number === page ? 'page' : undefined}
            onClick={() => onPage(number)}
          >
            {number}
          </button>
        ))}
        <button class="page-link" type="button" aria-label="Next page" aria-disabled={atEnd} onClick={() => !atEnd && onPage(page + 1)}>
          <Icon name="chevron-right" />
        </button>
      </div>
    </nav>
  );
}
