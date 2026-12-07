import type { Fact } from '@site-data/landing';
import type { Localized } from '@site-data/i18n';
import { T } from '../shell/T.js';

export interface FactStripProps {
  readonly facts: readonly Fact[];
  readonly label: Localized;
  readonly id?: string;
  readonly more?: { readonly text: Localized; readonly href: string };
}

function conditions(condition: Localized) {
  const pt = condition.pt.split(' · ');
  return condition.en.split(' · ').map((part, index) => ({ en: part, pt: pt[index] ?? part }));
}

/** Measured numbers in a single strip, with the conditions under each one. */
export function FactStrip({ facts, label, id, more }: FactStripProps) {
  return (
    <section
      class="section-sm landing-facts"
      id={id}
      aria-label={label.en}
      data-aria-en={label.en}
      data-aria-pt={label.pt}
    >
      <div class="container container-wide">
        <ul class="landing-facts-grid" data-stagger="fade-up">
          {facts.map((fact) => (
            <li class="metric" key={fact.label.en} data-measured={fact.condition ? 'true' : undefined}>
              <strong class="text-gradient">
                <T en={fact.value.en} pt={fact.value.pt} />
              </strong>
              <span>
                <T en={fact.label.en} pt={fact.label.pt} />
              </span>
              {fact.condition && (
                <span class="landing-fact-condition">
                  {conditions(fact.condition).map((condition) => (
                    <span key={condition.en}>
                      <T en={condition.en} pt={condition.pt} />
                    </span>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
        {more && (
          <p class="landing-facts-more">
            <a class="btn btn-link" href={more.href}>
              <T en={more.text.en} pt={more.text.pt} />
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
