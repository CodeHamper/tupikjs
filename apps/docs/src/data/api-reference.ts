import { l, type Localized } from './i18n';
import { apiCorePackages } from './api-reference-core';
import { apiMiddlewarePackages } from './api-reference-middleware';
import { apiRuntimePackages } from './api-reference-runtimes';
import { apiToolPackages } from './api-reference-tools';

/**
 * Referência de API escrita à mão a partir de packages/<pkg>/src/index.ts (e dos
 * módulos reexportados). Ao mudar um export público, atualize o arquivo do grupo.
 */
export type ApiKind = 'function' | 'class' | 'type' | 'const' | 'cli';

export interface ApiExport {
  name: string;
  kind: ApiKind;
  sig?: string;
  note?: Localized;
}

export interface ApiPackage {
  name: string;
  /** Âncora da seção (`#core`, `#create-tupik`). */
  id: string;
  purpose: Localized;
  status?: Localized;
  exports: readonly ApiExport[];
}

export const KIND_LABEL: Readonly<Record<ApiKind, Localized>> = {
  function: l('function', 'função'),
  class: l('class', 'classe'),
  type: l('type', 'tipo'),
  const: l('const', 'constante'),
  cli: l('command', 'comando'),
};

/** Pacotes na ordem da página: núcleo, runtimes, produção e ferramentas. */
export const apiPackages: readonly ApiPackage[] = [
  ...apiCorePackages,
  ...apiRuntimePackages,
  ...apiMiddlewarePackages,
  ...apiToolPackages,
];
