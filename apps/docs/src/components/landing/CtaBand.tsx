import type { Localized } from '@site-data/i18n';
import type { LandingLink } from '@site-data/landing';
import { T } from '../shell/T.js';

export interface CtaBandProps {
  readonly title: Localized;
  readonly lead: Localized;
  readonly primary: LandingLink;
  readonly secondary: LandingLink;
  /** Quiet links under the actions. */
  readonly links?: readonly LandingLink[];
}

/** Final call to action, on the brand band. */
export function CtaBand({ title, lead, primary, secondary, links = [] }: CtaBandProps) {
  return (
    <section class="section">
      <div class="container">
        <div class="cta-band cta-band-brand bg-noise" data-motion="scale">
          <h2 class="headline">
            <T en={title.en} pt={title.pt} />
          </h2>
          <p class="lead">
            <T en={lead.en} pt={lead.pt} />
          </p>
          <div class="hero-actions">
            <a class="btn btn-inverse btn-lg" href={primary.href}>
              <T en={primary.label.en} pt={primary.label.pt} />
            </a>
            <a class="btn btn-lg landing-cta-ghost" href={secondary.href}>
              <T en={secondary.label.en} pt={secondary.label.pt} />
            </a>
          </div>
          {links.length > 0 && (
            <ul class="landing-cta-links">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>
                    <T en={link.label.en} pt={link.label.pt} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
