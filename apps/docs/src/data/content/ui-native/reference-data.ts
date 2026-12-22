import { l, type Localized } from '../../i18n';
import generated from './reference.generated.json';
import { referencePt } from './reference-pt';

/**
 * O que o `@tupik/ui-native` diz de si: componentes, props, valores aceitos e o texto do `AGENTS.md`. O JSON sai do
 * pacote por `node scripts/build-ui-native-reference.mjs` (`pnpm ui-native:reference`), fica no repositório e é
 * conferido no teste do site, então o build do site não precisa do pacote.
 */

export interface ReferenceProp {
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  readonly default?: string;
  readonly description: string;
}

export interface ReferenceComponent {
  readonly name: string;
  readonly summary: string;
  readonly use: string;
  readonly avoid: string;
  readonly accessibility: readonly string[];
  readonly example: string;
  /** Props do React Native que o componente também aceita: `TextInputProps`. */
  readonly inherits?: string;
  readonly props: readonly ReferenceProp[];
}

export type RuleBlock =
  | { readonly kind: 'p'; readonly text: string }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly kind: 'table'; readonly head: readonly string[]; readonly rows: readonly (readonly string[])[] }
  | { readonly kind: 'code'; readonly code: string };

export interface RuleSection {
  readonly title: string;
  readonly blocks: readonly RuleBlock[];
}

export interface UiNativeReference {
  readonly theme: { readonly name: string; readonly props: readonly ReferenceProp[] };
  readonly components: readonly ReferenceComponent[];
  readonly values: Readonly<Record<string, readonly string[]>>;
  readonly rules: { readonly intro: readonly RuleBlock[]; readonly sections: readonly RuleSection[] };
}

// JSON importado tem `kind: string` e uma chave por linha de `values`; o formato é garantido por quem o gera.
export const uiNativeReference = generated as unknown as UiNativeReference;

/** O texto só tem código, igual nos dois idiomas. */
export const onlyCode = (text: string): boolean => !/[a-z]/i.test(text.replace(/`[^`]+`/g, ''));

/** O texto nos dois idiomas. Sem tradução, sai em inglês, e o teste do site aponta a frase. */
export const translated = (text: string): Localized => l(text, referencePt[text] ?? text);

export const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Markdown de uma linha (código e negrito, o que o pacote usa) em HTML. */
export const inlineHtml = (text: string): string =>
  escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

/** Um texto do pacote, traduzido e em HTML. */
export function packageText(text: string): Localized {
  const { en, pt } = translated(text);
  return l(inlineHtml(en), inlineHtml(pt));
}
