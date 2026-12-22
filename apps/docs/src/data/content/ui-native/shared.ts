import { l } from '../../i18n';
import { code, type Block, type Cell } from '../../guide-blocks';
import { REPO_URL } from '../../site';
import { snippets, type SnippetName } from './snippets';

/** A documentação do pacote fica no site: a referência das props e as regras para escrever telas. */
export const REFERENCE_PATH = '/docs/ui-native/reference/';
export const AGENTS_PATH = '/docs/ui-native/agents/';

/** No GitHub ficam só o histórico e o código. */
export const CHANGELOG_URL = `${REPO_URL}/blob/main/packages/ui-native/CHANGELOG.md`;
export const DEMO_URL = `${REPO_URL}/tree/main/examples/ui-native-demo`;

/** Âncora de um componente na referência: `ListItem` → `listitem`, a mesma que o README do pacote tem no GitHub. */
export const componentId = (name: string): string => name.toLowerCase();
export const componentHref = (name: string): string => `${REFERENCE_PATH}#${componentId(name)}`;

/** Um arquivo do app de exemplo, com o nome dele como rótulo. */
export const snippet = (name: SnippetName): Block => code(snippets[name], name);

/** Linha da tabela de componentes: o nome aponta para a referência dele, e as props citadas existem no pacote (há teste). */
export const component = (name: string, en: string, pt: string, props: readonly string[]): readonly Cell[] => [
  `<a href="${componentHref(name)}"><code>${name}</code></a>`,
  l(en, pt),
  props.map((prop) => `<code>${prop}</code>`).join(', '),
];
