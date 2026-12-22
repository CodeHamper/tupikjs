import type { Localized } from '../i18n';
import type { Benefit, Fact, Heading, LandingLink } from '../landing';

/** Linha da comparação: o que o pacote faz e como as alternativas comuns resolvem. */
export interface ComparisonRow {
  readonly feature: Localized;
  /** Uma célula por coluna, na ordem de `columns`. `true` = sim, `false` = não, texto = depende. */
  readonly cells: readonly (boolean | Localized)[];
}

export interface Comparison {
  readonly heading: Heading;
  /** A primeira coluna é sempre o pacote da página. */
  readonly columns: readonly string[];
  readonly rows: readonly ComparisonRow[];
}

/** Bloco mostrado na demonstração do `@tupik/ui-blocks`: o arquivo em `/ui/blocks/` e a altura da prévia. */
export interface PackageDemoBlock {
  readonly id: string;
  readonly title: Localized;
  readonly file: string;
  readonly height: number;
}

/** Imagem única com as telas de um app lado a lado: a largura de cada tela e o espaço entre elas, em pixels. */
export interface PackageDemoImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly screenWidth: number;
  readonly gap: number;
}

/** Uma tela da imagem, na ordem em que aparece nela. */
export interface PackageDemoScreen {
  readonly id: string;
  readonly title: Localized;
  readonly alt: Localized;
}

/**
 * Demonstração própria do pacote, renderizada entre o herói e os diferenciais.
 * Quatro tipos são ilhas em `src/islands/` — só a landing que a declara carrega o JavaScript dela;
 * `templates-preview` renderiza os cards no servidor e reusa a ilha de filtros da vitrine de `/examples/`;
 * `app-screens` é só HTML, com as telas recortadas de uma imagem.
 */
export type PackageDemo = { readonly heading: Heading } & (
  | { readonly kind: 'icon-explorer' }
  | { readonly kind: 'motion-effects' }
  | { readonly kind: 'blocks-preview'; readonly blocks: readonly PackageDemoBlock[] }
  | { readonly kind: 'charts-redraw' }
  | { readonly kind: 'templates-preview' }
  | { readonly kind: 'app-screens'; readonly image: PackageDemoImage; readonly screens: readonly PackageDemoScreen[]; readonly source: LandingLink }
);

export type PackageDemoKind = PackageDemo['kind'];

/** Landing de marketing de um pacote publicado, em /packages/<slug>/. */
export interface PackageLanding {
  /** Trecho da URL: `ui-icons` para `@tupik/ui-icons`. */
  readonly slug: string;
  /** Nome no npm. */
  readonly name: string;
  /** Ícone do sprite que representa o pacote no índice. */
  readonly icon: string;
  /** Uma linha para o índice de pacotes. */
  readonly tagline: Localized;
  readonly title: Localized;
  readonly accent: Localized;
  readonly lead: Localized;
  /** Meta description e Open Graph. */
  readonly description: Localized;
  readonly install: string;
  readonly docs: LandingLink;
  /** Links discretos sob as ações do herói: a referência no README ou o AGENTS.md, quando `docs` já é um guia do site. */
  readonly links?: readonly LandingLink[];
  readonly facts: readonly Fact[];
  readonly demo?: PackageDemo;
  readonly benefits: { readonly heading: Heading; readonly items: readonly Benefit[] };
  readonly showcase: {
    readonly heading: Heading;
    readonly points: readonly Localized[];
    readonly code: string;
    readonly label: string;
  };
  readonly comparison?: Comparison;
  readonly cta: { readonly title: Localized; readonly lead: Localized };
}
