import type { Heading } from '@site-data/landing';
import { T } from './shell/T.js';

export interface SectionHeaderProps {
  readonly heading: Heading;
  readonly id?: string;
  readonly center?: boolean;
}

export function SectionHeader({ heading, id, center = false }: SectionHeaderProps) {
  return (
    <header class={`section-header${center ? ' section-header-center' : ''}`}>
      {heading.eyebrow && (
        <p class="eyebrow">
          <T en={heading.eyebrow.en} pt={heading.eyebrow.pt} />
        </p>
      )}
      <h2 class="headline" id={id}>
        <T en={heading.title.en} pt={heading.title.pt} />
      </h2>
      {heading.lead && (
        <p class="lead">
          <T en={heading.lead.en} pt={heading.lead.pt} code />
        </p>
      )}
    </header>
  );
}
