import { l } from '@site-data/i18n';
import { deployGuides } from '@site-data/deploy-guides';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { CodeSnippet } from '../shell/CodeSnippet.js';
import { T } from '../shell/T.js';

/** Os seis guias de deploy, cada um com a âncora que os botões dos cards apontam. */
export function DeployGuides() {
  return (
    <Section id="deploy" class="section section-muted" containerClass="container stack stack-xl">
      <SectionHeader
        heading={{
          eyebrow: l('Deploy', 'Deploy'),
          title: l('From the card to a live URL.', 'Do card para uma URL no ar.'),
          lead: l(
            'Each card only offers the targets its own `template.json` declares. The steps below use the files that are already in the template.',
            'Cada card só oferece os destinos que o próprio `template.json` declara. Os passos abaixo usam os arquivos que já estão no template.',
          ),
        }}
      />
      <div class="template-guides">
        {deployGuides.map((guide) => (
          <article class="card template-guide" id={`deploy-${guide.id}`} key={guide.id}>
            <div class="card-body stack stack-sm">
              <h3 class="card-title">
                <T en={guide.title.en} pt={guide.title.pt} />
              </h3>
              <p class="card-description text-sm">
                <T en={guide.lead.en} pt={guide.lead.pt} code />
              </p>
              <ol class="template-guide__steps">
                {guide.steps.map((step) => (
                  <li class="template-guide__step" key={step.title.en}>
                    <p class="template-guide__step-title font-semibold">
                      <T en={step.title.en} pt={step.title.pt} />
                    </p>
                    <p class="text-sm text-muted">
                      <T en={step.body.en} pt={step.body.pt} code />
                    </p>
                    {step.code && <CodeSnippet code={step.code.body} label={step.code.label} />}
                  </li>
                ))}
              </ol>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
