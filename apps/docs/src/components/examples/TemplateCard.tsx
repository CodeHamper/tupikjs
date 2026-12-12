import {
  KIND_ICONS,
  KIND_LABELS,
  RUNTIME_LABELS,
  deployHref,
  sourceHref,
  targetsOf,
  type Template,
} from '@site-data/templates';
import { CodeSnippet } from '../shell/CodeSnippet.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/**
 * Um template da vitrine: imagem, resumo, comando de criação e só os destinos que ele declara.
 * `guidesBase` prefixa os links dos guias de deploy (âncoras `#deploy-*` de `/examples/`) quando o card
 * é renderizado fora da vitrine; o padrão vazio mantém os hrefs da própria vitrine inalterados.
 */
export function TemplateCard({
  template,
  guidesBase = '',
}: {
  readonly template: Template;
  readonly guidesBase?: string;
}) {
  const targets = targetsOf(template);
  const buttons = targets.filter((target) => target.external);
  const guides = targets.filter((target) => !target.external);
  return (
    <article
      class="card card-interactive template-card"
      data-template-card
      data-template-slug={template.slug}
      data-kind={template.kind}
      data-runtime={template.runtime}
    >
      {template.image ? (
        <div class="card-media template-card__media">
          <img src={template.image} alt={template.title.en} loading="lazy" decoding="async" />
        </div>
      ) : (
        <div class="card-media template-card__media template-card__placeholder" aria-hidden="true">
          <Icon name={KIND_ICONS[template.kind]} />
        </div>
      )}
      <div class="card-body stack stack-sm">
        <div class="cluster template-card__badges">
          <span class="badge badge-outline">
            <Icon name={KIND_ICONS[template.kind]} class="icon icon-sm" />
            <T en={KIND_LABELS[template.kind].en} pt={KIND_LABELS[template.kind].pt} />
          </span>
          <span class="badge badge-outline">
            <T en={RUNTIME_LABELS[template.runtime].en} pt={RUNTIME_LABELS[template.runtime].pt} />
          </span>
        </div>
        <h3 class="card-title">
          <T en={template.title.en} pt={template.title.pt} />
        </h3>
        <p class="card-description text-sm">
          <T en={template.summary.en} pt={template.summary.pt} code />
        </p>
        {template.env.length > 0 && (
          <p class="template-card__env text-sm">
            <span>
              <T en="Needs:" pt="Pede:" />
            </span>{' '}
            <code>{template.env.join(', ')}</code>
          </p>
        )}
        <CodeSnippet code={template.create} label="terminal" class="template-card__command" />
        <div class="template-card__footer stack stack-sm">
          {(template.demo || buttons.length > 0) && (
            <div class="template-card__actions">
              {template.demo && (
                <a class="btn btn-sm btn-primary" href={template.demo} target="_blank" rel="noopener">
                  <T en="Live preview" pt="Ver prévia" />
                  <Icon name="external-link" />
                </a>
              )}
              {buttons.map((target) => (
                <a class="btn btn-sm" href={deployHref(target.id, template)} target="_blank" rel="noopener" key={target.id}>
                  <T en={target.label.en} pt={target.label.pt} />
                </a>
              ))}
            </div>
          )}
          <p class="template-card__guides text-sm">
            {guides.length > 0 && (
              <>
                <T en="Guides:" pt="Guias:" />{' '}
                {guides.map((target, index) => (
                  <span key={target.id}>
                    {index > 0 && ' · '}
                    <a href={`${guidesBase}${deployHref(target.id, template)}`}>
                      <T en={target.label.en} pt={target.label.pt} />
                    </a>
                  </span>
                ))}
              </>
            )}
            <a class="template-card__source" href={sourceHref(template)} target="_blank" rel="noopener">
              <T en="Code" pt="Código" />
              <Icon name="external-link" />
            </a>
          </p>
        </div>
      </div>
    </article>
  );
}
