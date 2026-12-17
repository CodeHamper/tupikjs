import type { Localized } from '@site-data/i18n';
import type { LandingLink } from '@site-data/landing';
import { T } from '../shell/T.js';

export interface RuntimeStripProps {
  readonly label: Localized;
  readonly runtimes: readonly LandingLink[];
}

/** One line under the hero: where the same app runs, each name linked to its guide. */
export function RuntimeStrip({ label, runtimes }: RuntimeStripProps) {
  return (
    <section class="home-runtimes" aria-labelledby="home-runtimes-title">
      <div class="container container-wide home-runtimes-inner">
        <h2 class="home-runtimes-label" id="home-runtimes-title">
          <T en={label.en} pt={label.pt} />
        </h2>
        <ul class="home-runtimes-list">
          {runtimes.map((runtime) => (
            <li key={runtime.label.en}>
              <a class="home-runtime" href={runtime.href}>
                <T en={runtime.label.en} pt={runtime.label.pt} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
