import manifest from './manifest.generated.json';
import type { Localized } from '../i18n';

/**
 * O manifesto do @tupik/ui: o mesmo JSON que o pacote publica em `@tupik/ui/manifest`, gerado a partir do CSS, do JS
 * e de packages/ui/specs/*.mjs. O site instala o @tupik/ui publicado, então lê a cópia `manifest.generated.json`,
 * escrita por `node scripts/build-ui-manifest.mjs` (`pnpm ui:manifest`) e conferida no teste do site.
 * É a fonte servida em /ui/manifest.json e mostrada na seção "Contrato" das páginas de componentes.
 */

export type UiClassRole = 'base' | 'variant' | 'size' | 'modifier' | 'part' | 'state';

export interface UiManifestClass {
  readonly name: string;
  readonly role: string;
  readonly states: readonly string[];
}

export interface UiManifestAttribute {
  readonly name: string;
  readonly on: string;
  /** O CSS lê o atributo; quando false, só o script o usa. */
  readonly styled: boolean;
  readonly description: Localized;
}

export interface UiManifestComponent {
  readonly id: string;
  readonly name: Localized;
  readonly description: Localized;
  readonly selector: string;
  /** Raízes que são seletor de atributo (`[data-menu]`), com os estados que o CSS estiliza nelas. */
  readonly selectors?: readonly { readonly selector: string; readonly states: readonly string[] }[];
  readonly files: readonly string[];
  /** O comportamento precisa do ui.js. */
  readonly script: boolean;
  readonly classes: readonly UiManifestClass[];
  readonly attributes: readonly UiManifestAttribute[];
  readonly customProperties: readonly string[];
  readonly accessibility:
    | { readonly applicable: true; readonly notes: readonly Localized[] }
    | { readonly applicable: false; readonly reason: Localized };
  readonly usage: { readonly do: readonly Localized[]; readonly dont: readonly Localized[] };
  readonly tokens: readonly string[];
  readonly doc: { readonly slug: string; readonly url: string; readonly markdown: string; readonly markdownPt: string };
}

export interface UiManifest {
  readonly format: number;
  readonly package: { readonly name: string; readonly version: string; readonly license: string };
  readonly links: Readonly<Record<string, string>>;
  readonly tokens: readonly { readonly name: string; readonly kind: string; readonly value: string; readonly dark?: string }[];
  readonly components: readonly UiManifestComponent[];
}

// JSON importado tem `applicable: boolean`; a união acima é garantida pelo build do pacote (test/manifest.test.mjs).
export const uiManifest = manifest as unknown as UiManifest;

/** O arquivo como o pacote o grava: duas casas de indentação e uma linha em branco no fim. */
export const uiManifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
