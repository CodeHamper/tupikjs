import { catalogEntries, catalogMeta, uiCatalog } from '@site-data/ui/catalog';
import { uiManifest } from '@site-data/ui/manifest';
import { l } from '@site-data/i18n';
import { BRAND_SCRIPT, BrandChips } from '../landing/ui/BrandChips.js';
import { CtaBand } from '../landing/CtaBand.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';
import { DRAW_SCRIPT, FILTER_SCRIPT } from './catalog-scripts.js';
import { CatalogTile } from './CatalogTile.js';

const TEXT = {
  eyebrow: l('Component catalog', 'Catálogo de componentes'),
  components: l('components in the manifest', 'componentes no manifesto'),
  examples: l('live examples', 'exemplos ao vivo'),
  categories: l('categories', 'categorias'),
  theme: l('Dark theme', 'Tema escuro'),
  brand: l('Brand', 'Marca'),
  filter: l('Filter components', 'Filtrar componentes'),
  empty: l('No component matches the filter.', 'Nenhum componente corresponde ao filtro.'),
  clear: l('Clear filter', 'Limpar filtro'),
  docs: l('Read the docs', 'Ler a documentação'),
  manifest: l('Open manifest.json', 'Abrir manifest.json'),
  closingTitle: l('Found the piece. Now read its contract.', 'Peça encontrada. Agora leia o contrato dela.'),
  closingLead: l(
    'Each documentation page lists the classes, states, attributes, accessibility notes and usage rules of its components.',
    'Cada página da documentação lista classes, estados, atributos, notas de acessibilidade e regras de uso dos componentes.',
  ),
  agents: l('For AI agents', 'Para agentes de IA'),
} as const;

const FACTS = [
  { value: uiManifest.components.length, label: TEXT.components },
  { value: catalogEntries.length, label: TEXT.examples },
  { value: uiCatalog.length, label: TEXT.categories },
] as const;

/** The visual catalog: header with page-wide theme and brand, category index with a filter, and the tiles. */
export function CatalogPage() {
  return (
    <div class="ui-site ui-catalog">
      <header class="ui-cat-hero">
        <div class="hero-glow" aria-hidden="true" />
        <div class="container container-wide ui-cat-hero-inner">
          <nav aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-pt="Trilha">
            <ol class="breadcrumb">
              <li>
                <a href="/ui/">Tupik UI</a>
              </li>
              <li aria-current="page">
                <T en="Components" pt="Componentes" />
              </li>
            </ol>
          </nav>
          <p class="eyebrow">
            <T en={TEXT.eyebrow.en} pt={TEXT.eyebrow.pt} />
          </p>
          <h1 class="display ui-cat-title">
            <T en={catalogMeta.heading.en} pt={catalogMeta.heading.pt} />
          </h1>
          <p class="lead">
            <T en={catalogMeta.lead.en} pt={catalogMeta.lead.pt} code />
          </p>
          <ul class="ui-cat-facts">
            {FACTS.map((fact) => (
              <li key={fact.label.en}>
                <strong>{fact.value}</strong>
                <span>
                  <T en={fact.label.en} pt={fact.label.pt} />
                </span>
              </li>
            ))}
          </ul>
          <div class="ui-cat-controls">
            <button class="btn btn-sm" type="button" data-theme-toggle aria-pressed="true">
              <Icon name="moon" class="icon icon-sm" />
              <T en={TEXT.theme.en} pt={TEXT.theme.pt} />
            </button>
            <span class="ui-cat-controls-label" aria-hidden="true">
              <T en={TEXT.brand.en} pt={TEXT.brand.pt} />
            </span>
            <BrandChips />
            <span class="ui-cat-controls-links">
              <a class="btn btn-primary btn-sm" href="/ui/docs/getting-started/">
                <T en={TEXT.docs.en} pt={TEXT.docs.pt} />
              </a>
              <a class="btn btn-ghost btn-sm" href="/ui/manifest.json">
                manifest.json
              </a>
            </span>
          </div>
        </div>
      </header>

      <div class="ui-cat-index" data-catalog-index>
        <div class="container container-wide ui-cat-index-inner">
          <nav class="ui-cat-index-nav" aria-label="Categories" data-aria-en="Categories" data-aria-pt="Categorias">
            {uiCatalog.map((category) => (
              <a class="ui-cat-index-link" href={`#${category.id}`} data-catalog-link={category.id} key={category.id}>
                <T en={category.title.en} pt={category.title.pt} />
                <span class="ui-cat-count">{category.entries.length}</span>
              </a>
            ))}
          </nav>
          <label class="search ui-cat-filter">
            <Icon name="search" class="icon icon-sm" />
            <span class="sr-only">
              <T en={TEXT.filter.en} pt={TEXT.filter.pt} />
            </span>
            <input type="search" data-catalog-filter autocomplete="off" spellcheck={false} />
          </label>
          <span class="ui-cat-status" data-catalog-status role="status" />
        </div>
      </div>

      <div class="container container-wide ui-cat-body" data-catalog-body>
        <script dangerouslySetInnerHTML={{ __html: DRAW_SCRIPT }} />
        <div class="ui-cat-empty" data-catalog-empty hidden>
          <p>
            <T en={TEXT.empty.en} pt={TEXT.empty.pt} />
          </p>
          <button class="btn btn-sm" type="button" data-catalog-clear>
            <T en={TEXT.clear.en} pt={TEXT.clear.pt} />
          </button>
        </div>
        {uiCatalog.map((category) => (
          <section class="ui-cat-section" id={category.id} data-catalog-category={category.id} aria-labelledby={`${category.id}-title`} key={category.id}>
            <header class="ui-cat-section-head">
              <span class="icon-box">
                <Icon name={category.icon} />
              </span>
              <div>
                <h2 class="ui-cat-section-title" id={`${category.id}-title`}>
                  <a href={`#${category.id}`}>
                    <T en={category.title.en} pt={category.title.pt} />
                  </a>
                </h2>
                <p class="text-muted">
                  <T en={category.lead.en} pt={category.lead.pt} />
                </p>
              </div>
            </header>
            <div class="ui-cat-grid">
              {category.entries.map((entry) => (
                <CatalogTile entry={entry} key={entry.id} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <CtaBand
        title={TEXT.closingTitle}
        lead={TEXT.closingLead}
        primary={{ label: TEXT.docs, href: '/ui/docs/getting-started/' }}
        secondary={{ label: TEXT.agents, href: '/ui/docs/ai-agents/' }}
      />
      <script dangerouslySetInnerHTML={{ __html: BRAND_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: FILTER_SCRIPT }} />
    </div>
  );
}
