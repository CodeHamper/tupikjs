import type { Localized } from '../../i18n';
import type { Lang } from '../snippets';

/**
 * Modelo do catálogo visual de componentes (/ui/components/).
 * Cada item é um exemplo ao vivo: HTML real com as classes do @tupik/ui, escrito uma vez e renderizado nos dois
 * idiomas. O catálogo inteiro é conferido contra o manifesto do pacote: todo componente do manifesto aparece em
 * `covers` de algum item (test/ui-catalog.test.ts).
 */

/** Categorias do catálogo, na ordem em que aparecem na página. */
export type UiCatalogCategoryId = 'actions' | 'forms' | 'data' | 'feedback' | 'navigation' | 'layout' | 'chat' | 'effects';

/** Outro script que um exemplo precisa além do `ui.js`. */
export type UiCatalogScript = '@tupik/ui/js/data' | '@tupik/ui/js/mask';

export interface UiCatalogEntry {
  /** Identificador único em kebab-case; a âncora do item é `#c-<id>`. */
  id: string;
  name: Localized;
  /** Uma frase curta. Sem travessão. */
  text: Localized;
  /** Ids de componentes do manifesto (`/ui/manifest.json`) que o exemplo mostra. O primeiro define a página de docs. */
  covers: readonly string[];
  /** Script de exemplo quando o componente coberto não implica `ui.js` (tabela de dados, máscaras). */
  script?: UiCatalogScript;
  /** Âncora de uma seção da página de docs (sem `#`), quando há uma que trata do item. Sem ela, o link abre a página. */
  section?: string;
  /** O HTML do exemplo no idioma pedido. Texto visível e rótulos acessíveis passam pelo `t(lang, en, pt)`. */
  html: (lang: Lang) => string;
  /** Largura do item na grade: `md` (padrão, uma coluna), `wide` (duas colunas) ou `full` (a linha inteira). */
  size?: 'md' | 'wide' | 'full';
  /** `row` (padrão) alinha os filhos lado a lado e centraliza; `block` deixa o exemplo ocupar a largura do palco. */
  layout?: 'row' | 'block';
  /** Estados mostrados como variações estáticas no exemplo (ex.: `disabled`, `aria-invalid`), listados sob o texto. */
  states?: readonly string[];
}

export interface UiCatalogCategory {
  id: UiCatalogCategoryId;
  title: Localized;
  lead: Localized;
  /** Ícone do sprite do @tupik/ui-icons. */
  icon: string;
  entries: readonly UiCatalogEntry[];
}

/** Texto no idioma pedido, para usar dentro do HTML dos exemplos. */
export const t = (lang: Lang, en: string, pt: string): string => (lang === 'en' ? en : pt);
