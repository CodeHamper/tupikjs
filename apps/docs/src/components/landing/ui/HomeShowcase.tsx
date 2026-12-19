import { catalogAnchor, catalogEntries, catalogNeedsScript, UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { showcaseActions, showcaseHeading, showcasePanels } from '@site-data/ui/home';
import { catalogVariants } from '@site-lib/ui-catalog';
import { SectionHeader } from '../../SectionHeader.js';
import { Icon } from '../../shell/Icon.js';
import { T } from '../../shell/T.js';

const byId = new Map(catalogEntries.map((entry) => [entry.id, entry]));

/** Live components on the home page: catalog examples in one framed mosaic, each linking to its catalog item. */
export function HomeShowcase() {
  return (
    <section class="section ui-home-showcase" id="components" aria-labelledby="components-title">
      <div class="container container-wide stack stack-xl">
        <SectionHeader center heading={showcaseHeading} id="components-title" />
        <div class="ui-home-showcase-frame" data-motion="fade-up">
          <div class="browser-bar" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div class="ui-home-showcase-grid">
            {showcasePanels.map((panel) => {
              const entry = byId.get(panel.entry);
              if (entry === undefined) throw new Error(`Tupik UI home: catalog entry not found: ${panel.entry}`);
              return (
                <article class="ui-home-demo" data-showcase-entry={entry.id} data-span={panel.span} key={entry.id}>
                  {catalogVariants(entry).map((variant) => (
                    <div
                      class={`ui-home-demo-stage${entry.layout === 'block' ? ' ui-home-demo-stage-block' : ''}`}
                      lang={variant.lang}
                      key={variant.lang ?? 'all'}
                      dangerouslySetInnerHTML={{ __html: variant.html }}
                    />
                  ))}
                  <footer class="ui-home-demo-foot">
                    <a class="ui-home-demo-link" href={`${UI_CATALOG_PATH}#${catalogAnchor(entry)}`}>
                      <T en={entry.name.en} pt={entry.name.pt} />
                      <Icon name="arrow-up-right" class="icon icon-sm" />
                    </a>
                    {catalogNeedsScript(entry) && <span class="ui-home-demo-tag">ui.js</span>}
                  </footer>
                </article>
              );
            })}
          </div>
        </div>
        <div class="hero-actions ui-home-showcase-actions">
          <a class="btn btn-primary btn-lg" href={showcaseActions.primary.href}>
            <T en={showcaseActions.primary.label.en} pt={showcaseActions.primary.label.pt} />
            <Icon name="arrow-right" />
          </a>
          <a class="btn btn-lg" href={showcaseActions.secondary.href}>
            <T en={showcaseActions.secondary.label.en} pt={showcaseActions.secondary.label.pt} />
          </a>
        </div>
      </div>
    </section>
  );
}
