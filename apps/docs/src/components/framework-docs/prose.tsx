import type { ComponentChildren } from 'preact';

export interface PProps {
  readonly en: ComponentChildren;
  readonly pt: ComponentChildren;
}

/** One bilingual paragraph: both languages stay in the HTML, CSS shows the selected one. */
export function P({ en, pt }: PProps) {
  return (
    <>
      <p lang="en">{en}</p>
      <p lang="pt-BR">{pt}</p>
    </>
  );
}

export interface PointsProps {
  readonly en: ComponentChildren;
  readonly pt: ComponentChildren;
}

/** One bilingual `.docs-guide__points` list; each side receives its own `<li>` items. */
export function Points({ en, pt }: PointsProps) {
  return (
    <>
      <ul class="docs-guide__points" lang="en">
        {en}
      </ul>
      <ul class="docs-guide__points" lang="pt-BR">
        {pt}
      </ul>
    </>
  );
}
