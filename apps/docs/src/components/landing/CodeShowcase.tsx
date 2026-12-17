import type { ComponentChildren } from 'preact';
import type { Heading, LandingLink } from '@site-data/landing';
import type { Localized } from '@site-data/i18n';
import { SectionHeader } from '../SectionHeader.js';
import { CodeBlock } from '../shell/CodeBlock.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface CodeShowcaseProps {
  readonly heading: Heading;
  readonly points?: readonly Localized[];
  readonly code: string;
  readonly label: string;
  readonly more?: LandingLink;
  readonly id?: string;
  readonly muted?: boolean;
  /** Code on the left and copy on the right, from the two-column breakpoint up. */
  readonly reverse?: boolean;
  readonly children?: ComponentChildren;
}

/** Copy and points on the left, a highlighted source file on the right. */
export function CodeShowcase({ heading, points = [], code, label, more, id, muted = false, reverse = false, children }: CodeShowcaseProps) {
  return (
    <section class={`section${muted ? ' section-muted' : ''}`} id={id}>
      <div class={`container container-wide landing-showcase${reverse ? ' landing-showcase-reverse' : ''}`}>
        <div class="stack stack-lg landing-showcase-copy">
          <SectionHeader heading={heading} />
          {points.length > 0 && (
            <ul class="landing-points" data-stagger="fade-up">
              {points.map((point) => (
                <li key={point.en}>
                  <Icon name="check-circle" class="icon icon-sm" />
                  <span>
                    <T en={point.en} pt={point.pt} code />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {children}
          {more && (
            <a class="btn btn-link landing-more" href={more.href}>
              <T en={more.label.en} pt={more.label.pt} />
              <Icon name="arrow-right" />
            </a>
          )}
        </div>
        <div class="landing-showcase-code" data-motion="fade-up" data-motion-delay="150">
          <CodeBlock code={code} label={label} />
        </div>
      </div>
    </section>
  );
}
