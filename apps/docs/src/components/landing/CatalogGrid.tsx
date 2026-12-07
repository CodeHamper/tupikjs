import type { CatalogItem, Heading, LandingLink } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface CatalogGridProps {
  readonly heading: Heading;
  readonly items: readonly CatalogItem[];
  readonly more?: readonly LandingLink[];
  readonly id?: string;
  readonly muted?: boolean;
}

/** Compact grid of named items, used for runtimes, packages, examples and deploy targets. */
export function CatalogGrid({ heading, items, more, id, muted = false }: CatalogGridProps) {
  return (
    <Section class={`section${muted ? ' section-muted' : ''}`} containerClass="container stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader heading={heading} />
      <div class="grid-auto" data-stagger="fade-up">
        {items.map((item) => (
          <article class="card card-interactive" key={item.name}>
            <div class="card-body stack stack-sm">
              <div class="cluster cluster-between">
                <a class="card-link font-mono font-semibold" href={item.href}>
                  {item.name}
                </a>
                {item.badge && (
                  <span class="badge badge-outline">
                    <T en={item.badge.en} pt={item.badge.pt} />
                  </span>
                )}
              </div>
              <p class="text-sm text-muted">
                <T en={item.text.en} pt={item.text.pt} code />
              </p>
              {item.code && <code class="landing-code">{item.code}</code>}
            </div>
          </article>
        ))}
      </div>
      {more && more.length > 0 && (
        <p class="cluster">
          {more.map((link) => (
            <a class="btn btn-link" href={link.href} key={link.href}>
              <T en={link.label.en} pt={link.label.pt} />
              <Icon name="arrow-right" />
            </a>
          ))}
        </p>
      )}
    </Section>
  );
}
