import type { Heading, Step } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { T } from '../shell/T.js';

export interface StepFlowProps {
  readonly heading: Heading;
  readonly steps: readonly Step[];
  readonly id?: string;
}

/** The fixed order a request goes through, one card per stage. */
export function StepFlow({ heading, steps, id }: StepFlowProps) {
  return (
    <Section class="section" containerClass="container container-wide stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <ol class="landing-steps" data-stagger="fade-up">
        {steps.map((step, index) => (
          <li class="card landing-step" data-stage={step.id} key={step.id}>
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
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
