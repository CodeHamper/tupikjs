import { l, type Localized } from '../../i18n';
import { code, list, orderedList, p, section, table, type Block, type ContentGuide } from '../../guide-blocks';
import { packageText, uiNativeReference, type RuleBlock } from './reference-data';
import { REFERENCE_PATH, componentHref } from './shared';

const { components, rules } = uiNativeReference;
const names = new Set(components.map(({ name }) => name));

/** Na coluna do que usar, o nome de um componente leva à referência dele. */
const linked = (text: Localized): Localized => {
  const link = (html: string) => html.replace(/<code>(\w+)<\/code>/g, (tag, name: string) => (names.has(name) ? `<a href="${componentHref(name)}">${tag}</a>` : tag));
  return l(link(text.en), link(text.pt));
};

/** Coluna "Use" da tabela de componentes do AGENTS.md. */
const USE_COLUMN = 1;

function block(item: RuleBlock, title: Localized): Block {
  if (item.kind === 'code') return code(item.code, 'NewDelivery.tsx');
  if (item.kind === 'list') return (item.ordered ? orderedList : list)(...item.items.map(packageText));
  if (item.kind === 'table') {
    return table(
      title,
      item.head.map(packageText),
      item.rows.map((row) => row.map((cell, column) => (column === USE_COLUMN ? linked(packageText(cell)) : packageText(cell)))),
    );
  }
  const { en, pt } = packageText(item.text);
  return p(en, pt);
}

const about = l('About this file', 'Sobre este arquivo');

/** /docs/ui-native/agents/: o AGENTS.md do pacote, por inteiro e nos dois idiomas, e os arquivos para ferramentas. */
export const agentsGuide: ContentGuide = {
  slug: 'ui-native/agents',
  lead: l(
    'How to write a screen with the package: which component to use, the rules of design and accessibility, and a checklist.',
    'Como escrever uma tela com o pacote: qual componente usar, as regras de design e acessibilidade e uma lista de conferência.',
  ),
  sections: [
    section(
      about,
      p(
        'This is the text of the <code>AGENTS.md</code> that npm installs with the package, in English there and in both languages here.',
        'Este é o texto do <code>AGENTS.md</code> que o npm instala com o pacote, lá em inglês e aqui nos dois idiomas.',
      ),
      ...rules.intro.map((item) => block(item, about)),
    ),
    ...rules.sections.map(({ title, blocks }) => section(packageText(title), ...blocks.map((item) => block(item, packageText(title))))),
    section(
      l('What a tool can read', 'O que uma ferramenta pode ler'),
      table(
        l('Files for tools and agents', 'Arquivos para ferramentas e agentes'),
        [l('File', 'Arquivo'), l('What it has', 'O que tem')],
        [
          ['<code>@tupik/ui-native/agents</code>', l('These rules, as the Markdown file of the package.', 'Estas regras, no arquivo Markdown do pacote.')],
          [
            '<code>@tupik/ui-native/manifest</code>',
            l('Components, props, accepted values and tokens as JSON.', 'Componentes, props, valores aceitos e tokens em JSON.'),
          ],
          [
            '<a href="/docs/ui-native/reference.md"><code>/docs/ui-native/reference.md</code></a>',
            l(
              `<a href="${REFERENCE_PATH}">The component reference</a> in Markdown.`,
              `<a href="${REFERENCE_PATH}">A referência dos componentes</a> em Markdown.`,
            ),
          ],
          [
            '<a href="/docs/llms.txt"><code>/docs/llms.txt</code></a>',
            l('Every page of the documentation in Markdown, this guide included.', 'Toda página da documentação em Markdown, com este guia.'),
          ],
        ],
      ),
    ),
  ],
};
