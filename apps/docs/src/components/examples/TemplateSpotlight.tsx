import { DEPLOY_TARGETS, KIND_ICONS, KIND_LABELS, type Template, type TemplateKind } from '@site-data/templates';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

const KINDS = Object.keys(KIND_LABELS) as TemplateKind[];

/** Vitrine do herói: quantos templates existem por tipo, lido do próprio manifesto. */
export function TemplateSpotlight({ items }: { readonly items: readonly Template[] }) {
  return (
    <div class="template-spotlight card" data-motion="fade-up">
      <div class="template-spotlight__head">
        <span class="badge badge-brand">
          <T en="Marketplace" pt="Vitrine" />
        </span>
        <span class="text-sm text-muted">
          <T en={`${items.length} ready templates`} pt={`${items.length} templates prontos`} />
        </span>
      </div>
      <ul class="template-spotlight__kinds">
        {KINDS.map((kind) => (
          <li class="template-spotlight__kind" key={kind}>
            <span class="template-spotlight__icon">
              <Icon name={KIND_ICONS[kind]} />
            </span>
            <span class="template-spotlight__label">
              <T en={KIND_LABELS[kind].en} pt={KIND_LABELS[kind].pt} />
            </span>
            <strong class="template-spotlight__count">{items.filter((item) => item.kind === kind).length}</strong>
          </li>
        ))}
      </ul>
      <div class="template-spotlight__footer">
        <span>
          <T en="Node.js · Bun · Workers" pt="Node.js · Bun · Workers" />
        </span>
        <span>
          <T en={`${DEPLOY_TARGETS.length} deploy targets`} pt={`${DEPLOY_TARGETS.length} destinos de deploy`} />
        </span>
      </div>
    </div>
  );
}
