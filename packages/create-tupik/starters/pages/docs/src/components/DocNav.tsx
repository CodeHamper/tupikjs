import type { DocLink } from '../content/collection.js';

interface DocNavProps {
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

function Pager({ link, direction }: { readonly link: DocLink; readonly direction: 'Previous' | 'Next' }) {
  return (
    <a class="card card-link dc-pager" data-direction={direction === 'Previous' ? 'previous' : 'next'} href={link.href}>
      <div class="card-body stack stack-xs">
        <span class="dc-label">{direction === 'Previous' ? '← Previous' : 'Next →'}</span>
        <span class="font-semibold">{link.label}</span>
      </div>
    </a>
  );
}

/** Previous and next page cards at the end of an article. A missing side leaves its slot empty. */
export function DocNav({ prev, next }: DocNavProps) {
  return (
    <nav class="grid gap-4 sm:grid-cols-2" aria-label="Pagination">
      {prev === null ? <span /> : <Pager link={prev} direction="Previous" />}
      {next === null ? <span /> : <Pager link={next} direction="Next" />}
    </nav>
  );
}
