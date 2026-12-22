import type { Faq } from '@site-data/home';
import type { Heading } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface FaqListProps {
  readonly heading: Heading;
  readonly items: readonly Faq[];
  readonly id?: string;
}

/** Questions as native `<details>`: they open without JavaScript and the answers stay in the HTML. */
export function FaqList({ heading, items, id }: FaqListProps) {
  return (
    <Section class="section section-muted" containerClass="container stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <div class="home-faq">
        {items.map((item) => (
          <details class="home-faq-item" data-faq={item.id} key={item.id}>
            <summary>
              <h3 class="home-faq-question">
                <T en={item.question.en} pt={item.question.pt} />
              </h3>
              <Icon name="chevron-down" class="icon icon-sm home-faq-chevron" />
            </summary>
            <div class="home-faq-answer">
              <p>
                <T en={item.answer.en} pt={item.answer.pt} code />
              </p>
              {item.link && (
                <a class="btn btn-link btn-sm" href={item.link.href}>
                  <T en={item.link.label.en} pt={item.link.label.pt} />
                  <Icon name="arrow-right" class="icon icon-sm" />
                </a>
              )}
            </div>
          </details>
        ))}
      </div>
    </Section>
  );
}
