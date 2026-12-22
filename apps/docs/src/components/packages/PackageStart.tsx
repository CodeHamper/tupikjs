import type { PackageLanding } from '@site-data/package-pages';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { CodeBlock } from '../shell/CodeBlock.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/** Do comando à primeira tela, em etapas numeradas. Uma etapa com mais de um trecho ocupa a linha inteira. */
export function PackageStart({ heading, steps, more }: NonNullable<PackageLanding['start']>) {
  return (
    <Section class="section section-muted" containerClass="container container-wide stack stack-xl" id="start">
      <SectionHeader center heading={heading} />
      <ol class="pkg-start">
        {steps.map((step, index) => (
          <li class={`pkg-start__step${step.code.length > 1 ? ' pkg-start__step--wide' : ''}`} data-step={step.id} key={step.id}>
            <span class="landing-step-index" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 class="card-title">
              <T en={step.title.en} pt={step.title.pt} />
            </h3>
            <p class="text-muted">
              <T en={step.text.en} pt={step.text.pt} code />
            </p>
            <div class="pkg-start__code">
              {step.code.map(({ label, code }) => (
                <CodeBlock code={code} label={label} key={label} />
              ))}
            </div>
          </li>
        ))}
      </ol>
      <p class="cluster app-screens__source">
        {more.map((link) => (
          <a class="btn btn-link" href={link.href} key={link.href}>
            <T en={link.label.en} pt={link.label.pt} />
            <Icon name="arrow-right" />
          </a>
        ))}
      </p>
    </Section>
  );
}
