import { catalogComponent, type UiCatalogEntry } from '@site-data/ui/catalog';
import { catalogKeywords } from '@site-data/ui/catalog/keywords';
import { uiManifest } from '@site-data/ui/manifest';

/**
 * The matching rules of the catalog filter, as the source the page runs and the tests evaluate. Each typed word must
 * start some word of the text; accents, case and the dot of a class (`.btn`) do not count.
 */
export const CATALOG_MATCH_SOURCE = `
function fold(text){return text.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()}
function words(query){return fold(query).split(/[^a-z0-9-]+/).filter(Boolean)}
function matches(query,text){var folded=' '+text;return words(query).every(function(word){return folded.indexOf(' '+word)!==-1})}`;

const fold = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const split = (text: string): readonly string[] => fold(text).split(/[^a-z0-9]+/).filter(Boolean);

const classesById = new Map(uiManifest.components.map((component) => [component.id, component.classes.map((cls) => cls.name)]));

/** What an item is found by: its name in both languages, the components it shows, their classes and the synonyms. */
export function catalogSearchText(entry: UiCatalogEntry): string {
  const main = catalogComponent(entry);
  return [
    ...new Set([
      ...split(`${entry.name.en} ${entry.name.pt} ${entry.covers.join(' ')} ${catalogKeywords[entry.id] ?? ''}`),
      // Ids and classes also count whole (`date-field`, `btn-primary`). Only the main component gives its classes: the
      // others are there as part of the example.
      ...entry.covers,
      ...(main ? (classesById.get(main.id) ?? []) : []),
    ]),
  ].join(' ');
}
