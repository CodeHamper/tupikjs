import type { Localized } from '../i18n';
import type { Faq } from '../home';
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
  /** O que olhar na tela. */
  readonly text: Localized;
  /** Componentes do pacote que o arquivo da tela usa. */
  readonly uses: readonly string[];
  /** Código da tela, no repositório. */
  readonly source: LandingLink;
}

/** Componentes de um pacote para o mesmo tipo de tarefa. */
export interface PackagePartGroup {
  readonly id: string;
  readonly icon: string;
  readonly title: Localized;
  readonly text: Localized;
  readonly parts: readonly LandingPart[];
}

/** Um componente e o endereço da referência dele. */
export interface LandingPart {
  readonly name: string;
  readonly href: string;
}

/** Etapa de instalação: um ou mais trechos, cada um com o seu botão de copiar. */
export interface PackageStartStep {
  readonly id: string;
  readonly title: Localized;
  readonly text: Localized;
  readonly code: readonly { readonly label: string; readonly code: string }[];
}

/**
 * Demonstração própria do pacote, renderizada entre o herói e os diferenciais.
 * Quatro tipos são ilhas em `src/islands/` — só a landing que a declara carrega o JavaScript dela;
 * `templates-preview` renderiza os cards no servidor e reusa a ilha de filtros da vitrine de `/examples/`;
 * `app-screens` é só HTML e CSS, com as telas recortadas de uma imagem e escolhidas por botões de rádio.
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
  /** Segunda ação do herói; sem ela, o código do pacote no GitHub. */
  readonly secondary?: LandingLink;
  /** Três telas da demonstração `app-screens` no herói (esquerda, frente, direita), no lugar do emblema. */
  readonly heroScreens?: readonly [string, string, string];
  readonly facts: readonly Fact[];
  readonly demo?: PackageDemo;
  readonly benefits: { readonly heading: Heading; readonly items: readonly Benefit[] };
  /** Tudo o que o pacote tem, por tarefa. */
  readonly parts?: { readonly heading: Heading; readonly groups: readonly PackagePartGroup[]; readonly more: LandingLink };
  /** Instalação em etapas, para quando um arquivo só de exemplo (`showcase`) não basta. */
  readonly start?: { readonly heading: Heading; readonly steps: readonly PackageStartStep[]; readonly more: readonly LandingLink[] };
  readonly showcase?: {
    readonly heading: Heading;
    readonly points: readonly Localized[];
    readonly code: string;
    readonly label: string;
  };
  readonly comparison?: Comparison;
  readonly faq?: { readonly heading: Heading; readonly items: readonly Faq[] };
  readonly cta: { readonly title: Localized; readonly lead: Localized; readonly links?: readonly LandingLink[] };
}
