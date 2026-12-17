import type { StartStep } from '@site-data/home';
import type { Heading, LandingLink } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { CodeSnippet } from '../shell/CodeSnippet.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface StartStepsProps {
  readonly heading: Heading;
  readonly steps: readonly StartStep[];
  readonly more?: readonly LandingLink[];
  readonly id?: string;
}

/** Numbered steps from nothing to a running app, each with the command or the code to copy. */
export function StartSteps({ heading, steps, more = [], id }: StartStepsProps) {
  return (
    <Section class="section section-muted" containerClass="container container-wide stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <ol class="home-steps" data-stagger="fade-up">
        {steps.map((step, index) => (
          <li class="card home-step" data-step={step.id} key={step.id}>
            <div class="card-body stack stack-sm">
              <span class="landing-step-index" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 class="card-title">
                <T en={step.name.en} pt={step.name.pt} />
              </h3>
              <p class="card-description">
                <T en={step.body.en} pt={step.body.pt} code />
              </p>
              <CodeSnippet code={step.code} label={step.label} class="home-step-code" />
            </div>
          </li>
        ))}
      </ol>
      {more.length > 0 && (
        <p class="cluster home-center">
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
