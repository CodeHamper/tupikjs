import type { Localized } from '../i18n';

/**
 * Modelo das páginas de documentação do Tupik UI (/ui/docs/<slug>/).
 * Cada página é dado puro: o mesmo objeto gera o HTML (pessoas), o .md e o llms-full.txt (agentes).
 * Texto sempre nos dois idiomas com l(en, pt); HTML de exemplo pode ser um só (sem texto) ou Localized.
 */

/** Grupos da barra lateral, na ordem em que aparecem. */
export type UiGroupId = 'start' | 'foundations' | 'components' | 'motion' | 'charts' | 'patterns' | 'guides';

export interface UiGroup {
  id: UiGroupId;
  title: Localized;
  order: number;
}

/**
 * Um bloco de conteúdo dentro de uma seção.
 * - md: Markdown simples (veja lib/ui-markdown.ts): parágrafos, ###/####, listas, tabelas |, ```, > aviso, `código`, **negrito**, [link](url).
 * - example: HTML real, renderizado como prévia e como código copiável. Use Localized quando o exemplo tem texto.
 *   layout 'row' (padrão) alinha os filhos em linha; 'block' deixa a prévia em bloco (exemplos de largura total).
 *   frame 'iframe' isola o exemplo numa página própria (páginas inteiras, app-shell, position: fixed).
 * - code: trecho de código que não é renderizado (CSS, JS, terminal).
 * - html: HTML próprio da página (amostras de cor, tabelas geradas). Não vai para o .md; use `markdown` para o equivalente.
 */
export type UiBlock =
  | { kind: 'md'; text: Localized }
  | {
      kind: 'example';
      html: string | Localized;
      layout?: 'row' | 'block';
      frame?: 'inline' | 'iframe';
      /** Altura do iframe em px (só com frame: 'iframe'). */
      height?: number;
      /** O exemplo rola dentro do iframe (efeitos de scroll): a altura fica fixa em `height`. */
      scroll?: boolean;
      /** Scripts extras que o exemplo precisa no iframe (ex.: '/ui/assets/charts.js'). */
      scripts?: readonly string[];
      /** Folhas de estilo extras no iframe (ex.: '/ui/assets/motion.css'). */
      styles?: readonly string[];
    }
  | { kind: 'code'; lang: string; code: string; title?: Localized }
  | { kind: 'html'; html: Localized; markdown?: Localized };

export interface UiSection {
  /** Âncora estável em inglês (kebab-case). */
  id: string;
  title: Localized;
  blocks: readonly UiBlock[];
}

export interface UiDocPage {
  /** Caminho em inglês: /ui/docs/<slug>/. */
  slug: string;
  group: UiGroupId;
  order: number;
  title: Localized;
  /** Uma frase para a sidebar, a busca, o llms.txt e a imagem de compartilhamento. Sem travessão. */
  description: Localized;
  sections: readonly UiSection[];
}
