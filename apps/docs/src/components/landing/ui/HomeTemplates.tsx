import { l } from '@site-data/i18n';
import { closing, templates } from '@site-data/ui/home';
import { Icon } from '../../shell/Icon.js';
import { T } from '../../shell/T.js';
import { CtaBand } from '../CtaBand.js';

const TEXT = {
  eyebrow: l('Templates', 'Templates'),
  title: l('Start from a page that already works.', 'Comece de uma página que já funciona.'),
  all: l('All blocks and templates', 'Todos os blocos e templates'),
};

/** Template previews, each in both languages, followed by the closing call to action. */
export function HomeTemplates() {
  return (
    <>
      <section class="section ui-home-gallery">
        <div class="container container-wide stack stack-xl">
          <header class="section-header ui-home-templates-head" data-motion="fade-up">
            <div class="ui-home-templates-headtext">
              <p class="eyebrow">
                <T en={TEXT.eyebrow.en} pt={TEXT.eyebrow.pt} />
              </p>
              <h2 class="headline">
                <T en={TEXT.title.en} pt={TEXT.title.pt} />
              </h2>
            </div>
            <a class="btn btn-link ui-home-templates-all" href="/ui/docs/templates/">
              <T en={TEXT.all.en} pt={TEXT.all.pt} />
              <Icon name="arrow-right" />
            </a>
          </header>
          <div class="ui-home-templates" data-stagger="fade-up">
            {templates.map((template) => (
              <article class="card card-interactive template-card" key={template.file}>
                <div class="card-media" aria-hidden="true">
                  <iframe src={`/ui/templates/${template.file}.html`} title="" loading="lazy" tabindex={-1} scrolling="no" lang="en" />
                  <iframe src={`/ui/templates/pt-BR/${template.file}.html`} title="" loading="lazy" tabindex={-1} scrolling="no" lang="pt-BR" />
                </div>
                <div class="card-body">
                  <a class="card-link font-semibold" href={`/ui/templates/${template.file}.html`} lang="en">
                    {template.title.en}
                  </a>
                  <a class="card-link font-semibold" href={`/ui/templates/pt-BR/${template.file}.html`} lang="pt-BR">
                    {template.title.pt}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <CtaBand title={closing.title} lead={closing.lead} primary={closing.primary} secondary={closing.secondary} />
    </>
  );
}
