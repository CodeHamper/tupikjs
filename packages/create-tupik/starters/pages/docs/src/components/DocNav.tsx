import type { DocLink } from '../data/docs.js';

interface DocNavProps {
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

/** Previous and next links under an article; an empty slot keeps the other link on its side. */
export function DocNav({ prev, next }: DocNavProps) {
  return (
    <nav class="cluster cluster-between" aria-label="Pagination">
      {prev === null ? <span /> : <a class="btn" href={prev.href}>{'← ' + prev.label}</a>}
      {next === null ? <span /> : <a class="btn btn-primary" href={next.href}>{next.label + ' →'}</a>}
    </nav>
  );
}
