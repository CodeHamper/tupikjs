import { catalogAnchor, catalogDocHref, catalogNeedsScript, catalogScript, type UiCatalogEntry } from '@site-data/ui/catalog';
import { catalogSearchText } from '@site-lib/catalog-search';
import { catalogVariants } from '@site-lib/ui-catalog';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface CatalogTileProps {
  readonly entry: UiCatalogEntry;
}

/** One catalog item: the live example on a stage, then its name, a sentence, the states shown and the docs link. */
export function CatalogTile({ entry }: CatalogTileProps) {
  const anchor = catalogAnchor(entry);
  const doc = catalogDocHref(entry);
  const script = catalogScript(entry);
  const file = script === 'ui.js' ? script : `${script.split('/').pop() ?? script}.js`;
  const stage = `ui-cat-stage${entry.layout === 'block' ? ' ui-cat-stage-block' : ''}`;
  return (
    <article
      class="ui-cat-tile"
      id={anchor}
      data-catalog-entry={entry.id}
      data-covers={entry.covers.join(' ')}
      data-size={entry.size ?? 'md'}
      data-search={catalogSearchText(entry)}
    >
      {catalogVariants(entry).map((variant) => (
        <div class={stage} lang={variant.lang} key={variant.lang ?? 'all'} dangerouslySetInnerHTML={{ __html: variant.html }} />
      ))}
      <div class="ui-cat-info">
        <div class="ui-cat-head">
          <h3 class="ui-cat-name">
            <a href={`#${anchor}`}>
              <T en={entry.name.en} pt={entry.name.pt} />
            </a>
          </h3>
          {catalogNeedsScript(entry) && (
            <span
              class="badge badge-outline ui-cat-script"
              title={`Behavior needs ${script}`}
              data-title-en={`Behavior needs ${script}`}
              data-title-pt={`O comportamento precisa do ${script}`}
              data-aria-en={`Behavior needs ${script}`}
              data-aria-pt={`O comportamento precisa do ${script}`}
              aria-label={`Behavior needs ${script}`}
              role="img"
            >
              {file}
            </span>
          )}
        </div>
        <p class="ui-cat-text">
          <T en={entry.text.en} pt={entry.text.pt} code />
        </p>
        {entry.states && entry.states.length > 0 && (
          <ul class="ui-cat-states" aria-label="States shown" data-aria-en="States shown" data-aria-pt="Estados mostrados">
            {entry.states.map((state) => (
              <li key={state}>
                <code>{state}</code>
              </li>
            ))}
          </ul>
        )}
        {doc && (
          <a
            class="btn btn-link btn-sm ui-cat-doc"
            href={doc}
            aria-label={`${entry.name.en}: documentation`}
            data-aria-en={`${entry.name.en}: documentation`}
            data-aria-pt={`${entry.name.pt}: documentação`}
          >
            <T en="Documentation" pt="Documentação" />
            <Icon name="arrow-right" class="icon icon-sm" />
          </a>
        )}
      </div>
    </article>
  );
}
