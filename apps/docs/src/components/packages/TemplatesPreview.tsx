import { templates } from '@site-data/templates';
import TemplateFilters from '../../islands/template-filters.js';
import { TemplateCard } from '../examples/TemplateCard.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/**
 * Vitrine de templates na landing do create-tupik: os mesmos manifestos, filtros e cards de
 * `/examples/`, com os links dos guias de deploy apontando para as âncoras da própria vitrine.
 */
export function TemplatesPreview() {
  return (
    <div class="stack stack-xl">
      <TemplateFilters total={templates.length} />
      <div class="template-grid" data-stagger="fade-up">
        {templates.map((template) => (
          <TemplateCard template={template} guidesBase="/examples/" key={template.slug} />
        ))}
      </div>
      <p>
        <a href="/examples/">
          <T en="See every template and the deploy guides" pt="Ver todos os templates e os guias de deploy" />
          <Icon name="arrow-right" />
        </a>
      </p>
    </div>
  );
}
