import { Fragment } from 'preact';

export interface Crumb {
  readonly label: string;
  /** Left out for the current page and for a section, which has no page of its own. */
  readonly href?: string;
}

/** Path to the open page: Docs, then the section, then the title (the last crumb is the current page). */
export function Breadcrumbs({ crumbs }: { readonly crumbs: readonly Crumb[] }) {
  return (
    <nav class="breadcrumb" aria-label="Breadcrumb">
      {crumbs.map((crumb, index) => {
        const last = index === crumbs.length - 1;
        return (
          <Fragment key={crumb.label}>
            {index > 0 && (
              <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            )}
            {crumb.href === undefined || last ? (
              <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
            ) : (
              <a href={crumb.href}>{crumb.label}</a>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
