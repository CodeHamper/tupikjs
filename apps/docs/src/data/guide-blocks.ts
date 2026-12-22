import { l, type Localized } from './i18n';

/**
 * Blocos tipados dos guias escritos como dados (segurança, pacotes, receitas,
 * exemplos). `GuideSections` os renderiza. Textos `Localized` aceitam
 * HTML inline (`<code>`, `<a>`, `<strong>`); `code` aceita comentários «en|pt».
 */

/** Célula de tabela: string igual nos dois idiomas (código, nomes) ou texto traduzido. */
export type Cell = string | Localized;

export type Block =
  | { readonly kind: 'p'; readonly text: Localized }
  | { readonly kind: 'code'; readonly code: string; readonly label: string }
  | { readonly kind: 'list'; readonly items: readonly Localized[]; /** Lista numerada: a ordem importa. */ readonly ordered?: boolean }
  | {
      readonly kind: 'table';
      /** Rótulo acessível da região rolável da tabela. */
      readonly label: Localized;
      readonly head: readonly Localized[];
      readonly rows: readonly (readonly Cell[])[];
    }
  | { readonly kind: 'note'; readonly text: Localized };

export interface GuideSection {
  /** Âncora fixa do título, para links de outras páginas. Sem ela, o sumário cria uma a partir do título em inglês. */
  readonly id?: string;
  readonly title: Localized;
  readonly blocks: readonly Block[];
}

/** Página de guia gerada pelas rotas de /docs; o slug precisa existir em `docs.ts`. */
export interface ContentGuide {
  readonly slug: string;
  readonly lead: Localized;
  readonly sections: readonly GuideSection[];
}

export const p = (en: string, pt: string): Block => ({ kind: 'p', text: l(en, pt) });
export const code = (source: string, label = 'app.ts'): Block => ({ kind: 'code', code: source, label });
export const list = (...items: readonly Localized[]): Block => ({ kind: 'list', items });
export const orderedList = (...items: readonly Localized[]): Block => ({ kind: 'list', items, ordered: true });
export const note = (en: string, pt: string): Block => ({ kind: 'note', text: l(en, pt) });
export const table = (label: Localized, head: readonly Localized[], rows: readonly (readonly Cell[])[]): Block => ({
  kind: 'table',
  label,
  head,
  rows,
});
export const section = (title: Localized, ...blocks: readonly Block[]): GuideSection => ({ title, blocks });
