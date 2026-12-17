import uiPackage from '@tupik/ui/package.json';
import { l, type Localized } from '../i18n';
import { contractSection } from './contract';
import type { UiDocPage, UiGroup } from './types';

export type { UiBlock, UiDocPage, UiGroup, UiGroupId, UiSection } from './types';

/** Grupos da barra lateral do Tupik UI. */
export const uiGroups: readonly UiGroup[] = [
  { id: 'start', order: 1, title: l('Start', 'Começar') },
  { id: 'foundations', order: 2, title: l('Foundations', 'Fundamentos') },
  { id: 'components', order: 3, title: l('Components', 'Componentes') },
  { id: 'motion', order: 4, title: l('Motion', 'Animação') },
  { id: 'charts', order: 5, title: l('Charts', 'Gráficos') },
  { id: 'patterns', order: 6, title: l('Ready patterns', 'Padrões prontos') },
  { id: 'guides', order: 7, title: l('Guides', 'Guias') },
];

/** Cada arquivo em ./pages exporta `default` com uma página; a ordem vem de group + order. */
const modules = import.meta.glob<{ default: UiDocPage }>('./pages/*.ts', { eager: true });
const groupOrder = new Map(uiGroups.map((g) => [g.id, g.order]));

/** Páginas com componentes no manifesto do pacote ganham, no fim, a seção de contrato gerada dele. */
function withContract(page: UiDocPage): UiDocPage {
  const contract = contractSection(page.slug);
  return contract === undefined ? page : { ...page, sections: [...page.sections, contract] };
}

export const uiDocs: readonly UiDocPage[] = Object.values(modules)
  .map((m) => withContract(m.default))
  .sort((a, b) => (groupOrder.get(a.group) ?? 0) - (groupOrder.get(b.group) ?? 0) || a.order - b.order);

{
  const seen = new Set<string>();
  for (const page of uiDocs) {
    if (seen.has(page.slug)) throw new Error(`Tupik UI: slug repetido ${page.slug}`);
    seen.add(page.slug);
  }
}

/** Caminhos canônicos. */
export const UI_BASE = '/ui/';
export const uiDocHref = (slug: string): string => `/ui/docs/${slug}/`;
export const uiDocMdHref = (slug: string, lang: 'en' | 'pt-BR' = 'en'): string =>
  lang === 'en' ? `/ui/docs/${slug}.md` : `/ui/docs/${slug}.pt-BR.md`;
/** Onde o build do site copia os arquivos publicados dos pacotes @tupik/ui* (scripts/copy-ui.mjs). */
export const UI_ASSETS = '/ui/assets';

/** Versão exibida: a do @tupik/ui (os pacotes de UI andam juntos); antes da primeira publicação, "beta". */
export const UI_VERSION: string = uiPackage.version === '0.0.0' ? 'beta' : `v${uiPackage.version}`;

/** Textos gerais da seção. */
export const uiMeta = {
  title: l('Tupik UI: polished interfaces from plain HTML', 'Tupik UI: interfaces caprichadas com HTML puro'),
  description: l(
    'Tupik UI is a CSS framework with tokens, components, motion and charts, written so people and AI agents ship interfaces that look designed, not generated.',
    'Tupik UI é um framework CSS com tokens, componentes, animação e gráficos, escrito para pessoas e agentes de IA entregarem interfaces que parecem desenhadas, não geradas.',
  ),
  docsTitle: l('Tupik UI docs', 'Documentação do Tupik UI'),
} as const satisfies Record<string, Localized>;
