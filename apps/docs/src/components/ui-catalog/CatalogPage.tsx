import { catalogEntries, catalogMeta, uiCatalog } from '@site-data/ui/catalog';
import { uiManifest } from '@site-data/ui/manifest';
import { l } from '@site-data/i18n';
import { BRAND_SCRIPT, BrandChips } from '../landing/ui/BrandChips.js';
import { CtaBand } from '../landing/CtaBand.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';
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
  docs: l('Read the docs', 'Ler a documentação'),
  manifest: l('Open manifest.json', 'Abrir manifest.json'),
  closingTitle: l('Found the piece. Now read its contract.', 'Achou a peça. Agora leia o contrato dela.'),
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
        </div>
      </div>

      <div class="container container-wide ui-cat-body" data-catalog-body>
        <script dangerouslySetInnerHTML={{ __html: DRAW_SCRIPT }} />
        <p class="ui-cat-empty" data-catalog-empty role="status" hidden>
          <T en={TEXT.empty.en} pt={TEXT.empty.pt} />
        </p>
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

/**
 * Draws the catalog in steps: more than a hundred live examples are in the HTML, and laying all of them out at once is
 * what made the page slow to answer. It runs before the first category is parsed and sets `data-lazy` (see
 * ui-catalog.css), so the browser skips what is far from the window; after the load it draws the rest, two examples
 * per idle period, and removes the attribute.
 *
 * What needs the real heights draws everything first: an address with an anchor, a scroll position to restore, a click
 * on an anchor, the filter and printing.
 */
const DRAW_SCRIPT = `(function(){
var body=document.querySelector('[data-catalog-body]');if(!body)return;
var KEY='tupik-catalog-scrolled',scrolled=false;
try{var entry=performance.getEntriesByType('navigation')[0];scrolled=!!entry&&entry.type!=='navigate'&&sessionStorage.getItem(KEY)==='1'}catch(error){}
window.addEventListener('pagehide',function(){try{sessionStorage.setItem(KEY,window.scrollY>0?'1':'0')}catch(error){}});
if(window.location.hash||scrolled)return;
body.setAttribute('data-lazy','');
function all(){body.removeAttribute('data-lazy')}
window.addEventListener('click',function(event){var link=event.target&&event.target.closest?event.target.closest('a[href^="#"]'):null;if(link)all()},true);
window.addEventListener('beforeprint',all);
document.addEventListener('input',function(event){if(event.target.hasAttribute('data-catalog-filter'))all()},true);
var idle=window.requestIdleCallback?function(next){window.requestIdleCallback(next,{timeout:500})}:function(next){setTimeout(next,50)};
window.addEventListener('load',function(){
var tiles=body.querySelectorAll('[data-catalog-entry]'),at=0;
function step(){
if(!body.hasAttribute('data-lazy'))return;
for(var end=Math.min(at+2,tiles.length);at<end;at+=1){tiles[at].setAttribute('data-drawn','')}
if(at<tiles.length)idle(step);else all()}
idle(step)});
})();`.replace(/\n/g, '');

/**
 * Filter: hides the tiles whose name (either language) or component ids do not contain the typed text, then the
 * categories left empty. Without the script every tile stays visible and the field does nothing harmful.
 */
const FILTER_SCRIPT = `(function(){var input=document.querySelector('[data-catalog-filter]');if(!input)return;var empty=document.querySelector('[data-catalog-empty]');function apply(){var query=input.value.trim().toLowerCase();var total=0;document.querySelectorAll('[data-catalog-category]').forEach(function(section){var shown=0;section.querySelectorAll('[data-catalog-entry]').forEach(function(tile){var match=query===''||(tile.getAttribute('data-search')||'').indexOf(query)!==-1;tile.hidden=!match;if(match)shown+=1;});section.hidden=shown===0;total+=shown;var link=document.querySelector('[data-catalog-link="'+section.id+'"]');if(link)link.toggleAttribute('data-empty',shown===0);});if(empty)empty.hidden=total!==0;}input.addEventListener('input',apply);input.addEventListener('keydown',function(event){if(event.key==='Escape'&&input.value!==''){input.value='';apply();}});var pt=function(){return document.documentElement.getAttribute('data-lang')==='pt-BR';};function label(){input.setAttribute('placeholder',pt()?'Filtrar: botão, tabela, chat':'Filter: button, table, chat');}label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']});})();`;
