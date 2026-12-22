import { l } from '../../i18n';
import { code, type Block, type Cell } from '../../guide-blocks';
import { REPO_URL } from '../../site';
import { snippets, type SnippetName } from './snippets';

/** Pasta do pacote no GitHub: o README (referência das props) e o AGENTS.md. */
export const PACKAGE_URL = `${REPO_URL}/tree/main/packages/ui-native`;
export const README_URL = `${PACKAGE_URL}#readme`;
export const AGENTS_URL = `${REPO_URL}/blob/main/packages/ui-native/AGENTS.md`;
export const DEMO_URL = `${REPO_URL}/tree/main/examples/ui-native-demo`;

/** Um arquivo do app de exemplo, com o nome dele como rótulo. */
export const snippet = (name: SnippetName): Block => code(snippets[name], name);

/** Linha da tabela de componentes: o nome aponta para as props no README, e as props citadas existem no pacote (há teste). */
export const component = (name: string, en: string, pt: string, props: readonly string[]): readonly Cell[] => [
  `<a href="${PACKAGE_URL}#${name.toLowerCase()}"><code>${name}</code></a>`,
  l(en, pt),
  props.map((prop) => `<code>${prop}</code>`).join(', '),
];
