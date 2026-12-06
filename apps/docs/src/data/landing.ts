import type { Localized } from './i18n';

/** Tipos das seções de landing (família, framework, Pages e UI), todas feitas com o @tupik/ui. */

export interface LandingLink {
  label: Localized;
  href: string;
}

/** Cabeçalho de seção: sobrelinha, título e texto de apoio. */
export interface Heading {
  eyebrow?: Localized;
  title: Localized;
  lead?: Localized;
}

/** Um número da faixa de fatos. `condition` (partes separadas por " · ") diz como foi medido. */
export interface Fact {
  value: Localized;
  label: Localized;
  condition?: Localized;
}

/** Peça da amostra de componentes reais num cartão do bento. */
export interface PreviewPiece {
  kind: 'button-primary' | 'button' | 'badge-success' | 'badge-warning' | 'input';
  label: Localized;
}

/** Cartão de benefício: ícone do sprite do @tupik/ui-icons, título, texto e links para a doc. */
export interface Benefit {
  id: string;
  icon: string;
  title: Localized;
  text: Localized;
  /** O título vira link para cá. */
  href?: string;
  links?: readonly LandingLink[];
  /** Ocupa duas colunas no desktop. */
  wide?: boolean;
  preview?: readonly PreviewPiece[];
}

/** Cartão de catálogo (pacote, exemplo, runtime): nome em mono, texto curto e um trecho opcional. */
export interface CatalogItem {
  name: string;
  text: Localized;
  href: string;
  badge?: Localized;
  code?: string;
}

/** Etapa numerada de um fluxo em ordem fixa. */
export interface Step {
  id: string;
  name: Localized;
  body: Localized;
}

/** Produto da família Tupik, na home. */
export interface Product {
  id: 'framework' | 'pages' | 'ui';
  name: string;
  icon: string;
  status: Localized;
  tagline: Localized;
  points: readonly Localized[];
  href: string;
  install: string;
}
