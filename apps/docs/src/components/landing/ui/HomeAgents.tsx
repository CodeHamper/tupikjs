import { l } from '@site-data/i18n';
import { agentFiles, agentPrompt, packages, packagesHeading } from '@site-data/ui/home';
import { CodeSnippet } from '../../shell/CodeSnippet.js';
import { Icon } from '../../shell/Icon.js';
import { T } from '../../shell/T.js';
import { CatalogGrid } from '../CatalogGrid.js';

const TEXT = {
  eyebrow: l('Built for AI agents', 'Feito para agentes de IA'),
  title: l('Your agent reads the rules instead of guessing.', 'Seu agente lê as regras, em vez de adivinhar.'),
  lead: l(
    'Every page is published as Markdown, every valid class is listed, and the rules say what never to do. Paste the prompt and the first draft starts from those rules.',
    'Cada página é publicada em Markdown, toda classe válida está listada e as regras dizem o que nunca fazer. Cole o prompt e o primeiro rascunho já parte dessas regras.',
  ),
  prompt: l('Prompt', 'Prompt'),
};

/** Agent files and the prompt that points an agent at them, followed by the packages. */
export function HomeAgents() {
  return (
    <>
      <section class="section section-muted ui-home-agents">
        <div class="container split">
          <div class="stack stack-lg" data-motion="fade-up">
            <p class="eyebrow">
              <T en={TEXT.eyebrow.en} pt={TEXT.eyebrow.pt} />
            </p>
            <h2 class="headline">
              <T en={TEXT.title.en} pt={TEXT.title.pt} />
            </h2>
            <p class="lead">
              <T en={TEXT.lead.en} pt={TEXT.lead.pt} />
            </p>
            <div lang="en">
              <CodeSnippet code={agentPrompt.en} label={TEXT.prompt.en} />
            </div>
            <div lang="pt-BR">
              <CodeSnippet code={agentPrompt.pt} label={TEXT.prompt.pt} />
            </div>
          </div>
          <ul class="ui-home-files" data-stagger="fade-up">
            {agentFiles.map((file) => (
              <li class="card card-interactive" key={file.name}>
                <div class="card-body cluster">
                  <span class="icon-box icon-box-neutral">
                    <Icon name="file-text" />
                  </span>
                  <div class="stack stack-xs">
                    <a class="card-link font-mono font-semibold" href={file.href}>
                      {file.name}
                    </a>
                    <span class="text-sm text-muted">
                      <T en={file.text.en} pt={file.text.pt} />
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CatalogGrid heading={packagesHeading} items={packages} />
    </>
  );
}
