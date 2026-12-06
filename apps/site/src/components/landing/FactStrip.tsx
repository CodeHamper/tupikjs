import { familyFacts } from '@site-data/family';
import type { Localized } from '@site-data/i18n';
import { T } from '../T.js';

function conditions(condition: Localized) {
  const pt = condition.pt.split(' · ');
  return condition.en.split(' · ').map((part, index) => ({ en: part, pt: pt[index] ?? part }));
}

/** The measured numbers under the hero. */
export function FactStrip() {
  return (
    <section class="section-sm landing-facts" aria-label="Facts" data-aria-en="Facts" data-aria-pt="Números">
      <div class="container container-wide">
        <ul class="landing-facts-grid">
          {familyFacts.map((fact) => (
            <li class="metric" key={fact.label.en}>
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
      </div>
    </section>
  );
}
