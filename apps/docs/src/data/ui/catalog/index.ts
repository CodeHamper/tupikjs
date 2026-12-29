import { l } from '../../i18n';
import { uiManifest, type UiManifestComponent } from '../manifest';
import actions from './actions';
import chat from './chat';
import content from './content';
import data from './data';
import effects from './effects';
import feedback from './feedback';
import formsBasic from './forms-basic';
import formsFields from './forms-fields';
import layout from './layout';
import navigation from './navigation';
import type { UiCatalogCategory, UiCatalogEntry, UiCatalogScript } from './types';

export type { UiCatalogCategory, UiCatalogCategoryId, UiCatalogEntry, UiCatalogScript } from './types';

/** Catálogo visual de componentes do Tupik UI (/ui/components/): categorias e itens, na ordem da página. */

export const UI_CATALOG_PATH = '/ui/components/';

export const catalogMeta = {
  title: l('Components · Tupik UI', 'Componentes · Tupik UI'),
  heading: l('Every component, live.', 'Todos os componentes, ao vivo.'),
  description: l(
    'The visual catalog of Tupik UI: every component rendered live from plain HTML, grouped by purpose, with states, both themes and a link to its documentation.',
    'O catálogo visual do Tupik UI: todos os componentes renderizados ao vivo com HTML puro, agrupados por função, com estados, nos dois temas e com link para a documentação.',
  ),
  lead: l(
    'Each tile below is real HTML with the classes of `@tupik/ui`, not a picture. Click, type and tab through it, switch theme and brand for the whole page, then open the documentation for the markup and the contract.',
    'Cada quadro abaixo é HTML real com as classes do `@tupik/ui`, não uma imagem. Clique, digite e use o teclado, troque o tema e a marca de toda a página, e abra a documentação para ver a marcação e o contrato.',
  ),
} as const;

export const uiCatalog: readonly UiCatalogCategory[] = [
  {
    id: 'actions',
    icon: 'zap',
    title: l('Actions', 'Ações'),
    lead: l('Buttons and the small controls that start something.', 'Botões e os controles pequenos que iniciam alguma coisa.'),
    entries: actions,
  },
  {
    id: 'forms',
    icon: 'edit',
    title: l('Input and forms', 'Entrada e formulários'),
    lead: l('Fields with labels, hints and errors, and the richer inputs built on them.', 'Campos com rótulo, dica e erro, e os campos mais elaborados construídos sobre eles.'),
    entries: [...formsBasic, ...formsFields],
  },
  {
    id: 'data',
    icon: 'table',
    title: l('Display and data', 'Exibição e dados'),
    lead: l('Cards, tables, lists, numbers and long text.', 'Cartões, tabelas, listas, números e textos longos.'),
    entries: [...data, ...content],
  },
  {
    id: 'feedback',
    icon: 'bell',
    title: l('Feedback and overlays', 'Feedback e sobreposições'),
    lead: l('What tells people something happened, and what opens above the page.', 'O que avisa que algo aconteceu e o que se abre sobre a página.'),
    entries: feedback,
  },
  {
    id: 'navigation',
    icon: 'compass',
    title: l('Navigation', 'Navegação'),
    lead: l('Finding the way: bars, tabs, steps and pages.', 'Achar o caminho: barras, abas, etapas e páginas.'),
    entries: navigation,
  },
  {
    id: 'layout',
    icon: 'layout',
    title: l('Layout and app shell', 'Layout e app shell'),
    lead: l('The primitives that arrange a page and the frame of an application.', 'As primitivas que organizam a página e a moldura da aplicação.'),
    entries: layout,
  },
  {
    id: 'chat',
    icon: 'messages',
    title: l('Conversation and assistants', 'Conversa e assistentes'),
    lead: l('Messages, the composer, tool calls and sources for assistant screens.', 'Mensagens, campo de escrita, chamadas de ferramenta e fontes para telas de assistente.'),
    entries: chat,
  },
  {
    id: 'effects',
    icon: 'sparkle',
    title: l('Surfaces and effects', 'Superfícies e efeitos'),
    lead: l('Decoration used with restraint: backgrounds, borders and glow.', 'Decoração usada com parcimônia: fundos, bordas e brilho.'),
    entries: effects,
  },
];

export const catalogEntries: readonly UiCatalogEntry[] = uiCatalog.flatMap((category) => category.entries);

const components = new Map<string, UiManifestComponent>(uiManifest.components.map((component) => [component.id, component]));

/** O componente do manifesto que define a página de docs de um item (o primeiro de `covers`). */
export function catalogComponent(entry: UiCatalogEntry): UiManifestComponent | undefined {
  const first = entry.covers[0];
  return first === undefined ? undefined : components.get(first);
}

/** Link da documentação de um item: a página do componente principal e, quando há, a seção que trata dele. */
export function catalogDocHref(entry: UiCatalogEntry): string | undefined {
  const component = catalogComponent(entry);
  if (component === undefined) return undefined;
  return `/ui/docs/${component.doc.slug}/${entry.section === undefined ? '' : `#${entry.section}`}`;
}

/** O exemplo precisa de um script que não é o `ui.js`: o campo declara, ou um componente coberto tem comportamento. */
export function catalogNeedsScript(entry: UiCatalogEntry): boolean {
  return entry.script !== undefined || entry.covers.some((id) => components.get(id)?.script === true);
}

/** O script de que o exemplo precisa: o da tabela de dados ou o das máscaras quando é o caso; senão, `ui.js`. */
export const catalogScript = (entry: UiCatalogEntry): 'ui.js' | UiCatalogScript =>
  entry.script ?? (entry.covers.includes('data-table') ? '@tupik/ui/js/data' : 'ui.js');

/** Âncora de um item na página do catálogo. */
export const catalogAnchor = (entry: UiCatalogEntry): string => `c-${entry.id}`;

{
  const seen = new Set<string>();
  for (const entry of catalogEntries) {
    if (seen.has(entry.id)) throw new Error(`Tupik UI: item repetido no catálogo: ${entry.id}`);
    seen.add(entry.id);
  }
}
