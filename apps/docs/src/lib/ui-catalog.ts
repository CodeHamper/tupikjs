import type { UiCatalogEntry } from '@site-data/ui/catalog';
import { dedent, suffixIds } from './ui-markdown';

/** One rendered copy of a catalog example: the language it is written in (none when the example has no text). */
export interface CatalogVariant {
  readonly lang: 'en' | 'pt-BR' | undefined;
  readonly html: string;
}

/**
 * The Portuguese copy lives in the same document as the English one, so its ids get the `-pt` suffix. `suffixIds`
 * covers the HTML and ARIA references (and `data-count-for` / `data-file-list`, which end in `for` and `list`);
 * `data-copy` holds a selector, so it is rewritten here.
 */
function portugueseIds(html: string): string {
  return suffixIds(html).replace(/\bdata-copy="#([\w-]+)"/g, (_match, id: string) => `data-copy="#${id}-pt"`);
}

/** The copies of an example to render: one per language, or a single one when both languages give the same HTML. */
export function catalogVariants(entry: UiCatalogEntry): readonly CatalogVariant[] {
  const en = dedent(entry.html('en'));
  const pt = dedent(entry.html('pt'));
  if (en === pt && !/\bid="/.test(en)) return [{ lang: undefined, html: en }];
  return [
    { lang: 'en', html: en },
    { lang: 'pt-BR', html: portugueseIds(pt) },
  ];
}
