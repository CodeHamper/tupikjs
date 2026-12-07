import type { Benefit, Heading } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { BenefitCard } from './BenefitCard.js';

export interface BenefitBentoProps {
  readonly heading: Heading;
  readonly items: readonly Benefit[];
  readonly id?: string;
  readonly muted?: boolean;
}

/** Benefit cards in the bento grid. */
export function BenefitBento({ heading, items, id, muted = false }: BenefitBentoProps) {
  return (
    <Section class={`section${muted ? ' section-muted' : ''}`} containerClass="container stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <div class="bento" data-stagger="fade-up">
        {items.map((item) => (
          <BenefitCard item={item} key={item.id} />
        ))}
      </div>
    </Section>
  );
}
