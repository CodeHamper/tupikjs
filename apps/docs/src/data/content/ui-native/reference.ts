import { l } from '../../i18n';
import { code, list, p, section, table, type Block, type Cell, type ContentGuide, type GuideSection } from '../../guide-blocks';
import { escapeHtml, packageText, uiNativeReference, type ReferenceComponent, type ReferenceProp } from './reference-data';
import { AGENTS_PATH, componentId } from './shared';

const { components, theme, values } = uiNativeReference;

const VALUES_ID = 'accepted-values';

/** O tipo de uma prop; o nome de um conjunto de valores leva à lista deles, e o dos ícones, ao explorador. */
const typeHtml = (type: string): string =>
  escapeHtml(type).replace(/\b[A-Z]\w+\b/g, (name) => {
    if (name === 'IconName') return `<a href="/packages/ui-icons/#demo">${name}</a>`;
    return name in values ? `<a href="#${VALUES_ID}">${name}</a>` : name;
  });

const nameCell = ({ name, required }: ReferenceProp): Cell => {
  const prop = `<code>${name}</code>`;
  return required ? l(`${prop} <span class="api-table__note">required</span>`, `${prop} <span class="api-table__note">obrigatória</span>`) : prop;
};

const propsTable = (name: string, props: readonly ReferenceProp[]): Block =>
  table(
    l(`${name} props`, `Props do ${name}`),
    [l('Prop', 'Prop'), l('Type', 'Tipo'), l('Default', 'Padrão'), l('Description', 'Descrição')],
    props.map((prop) => [
      nameCell(prop),
      `<code>${typeHtml(prop.type)}</code>`,
      prop.default === undefined ? '' : `<code>${escapeHtml(prop.default)}</code>`,
      packageText(prop.description),
    ]),
  );

function componentSection({ name, summary, use, avoid, accessibility, example, inherits, props }: ReferenceComponent): GuideSection {
  const about = packageText(summary);
  const [when, careful] = [packageText(use), packageText(avoid)];
  return {
    ...section(
      l(name, name),
      inherits === undefined
        ? p(about.en, about.pt)
        : p(
            `${about.en} Also takes the props of the native <code>${inherits}</code>.`,
            `${about.pt} Também aceita as props nativas de <code>${inherits}</code>.`,
          ),
      list(
        l(`<strong>When to use:</strong> ${when.en}`, `<strong>Quando usar:</strong> ${when.pt}`),
        l(`<strong>Watch out:</strong> ${careful.en}`, `<strong>Atenção:</strong> ${careful.pt}`),
      ),
      code(example, `${name}.tsx`),
      propsTable(name, props),
      p('<strong>Accessibility</strong>', '<strong>Acessibilidade</strong>'),
      list(...accessibility.map(packageText)),
    ),
    id: componentId(name),
  };
}

/** /docs/ui-native/reference/: todas as props de cada componente, com uma âncora por componente (`#button`). */
export const referenceGuide: ContentGuide = {
  slug: 'ui-native/reference',
  lead: l(
    `Every prop of the ${components.length} components and of the theme, with its type and its default.`,
    `Todas as props dos ${components.length} componentes e do tema, com o tipo e o padrão de cada uma.`,
  ),
  sections: [
    section(
      l('About this reference', 'Sobre esta referência'),
      p(
        'This page is generated from the TypeScript source of the package. Every component is imported from <code>@tupik/ui-native</code>, and the components are in alphabetical order after <code>ThemeProvider</code>.',
        'Esta página é gerada do código TypeScript do pacote. Todo componente é importado de <code>@tupik/ui-native</code>, e os componentes estão em ordem alfabética depois do <code>ThemeProvider</code>.',
      ),
      list(
        l(
          'To choose a component by task, start with <a href="/docs/ui-native/components/">the components guide</a>. It also has the hooks.',
          'Para escolher um componente pela tarefa, comece pelo <a href="/docs/ui-native/components/">guia de componentes</a>. Ele também tem os hooks.',
        ),
        l(
          'For the subjects that cross components, see <a href="/docs/ui-native/forms/">forms</a>, <a href="/docs/ui-native/theme/">theme and brands</a>, <a href="/docs/ui-native/icons/">icons</a>, <a href="/docs/ui-native/motion/">motion</a> and <a href="/docs/ui-native/accessibility/">accessibility and limits</a>.',
          'Para os assuntos que passam por vários componentes, veja <a href="/docs/ui-native/forms/">formulários</a>, <a href="/docs/ui-native/theme/">tema e marcas</a>, <a href="/docs/ui-native/icons/">ícones</a>, <a href="/docs/ui-native/motion/">movimento</a> e <a href="/docs/ui-native/accessibility/">acessibilidade e limites</a>.',
        ),
        l(
          `For the rules of a whole screen, read <a href="${AGENTS_PATH}">the rules for coding agents</a>. They are for people too.`,
          `Para as regras de uma tela inteira, leia <a href="${AGENTS_PATH}">as regras para agentes de código</a>. Elas também servem para pessoas.`,
        ),
      ),
    ),
    {
      ...section(
        l(theme.name, theme.name),
        p(
          'Goes around the whole app and gives the theme to the components. <a href="/docs/ui-native/">The first page of the guide</a> shows where to put it.',
          'Fica em volta do app inteiro e dá o tema aos componentes. <a href="/docs/ui-native/">A primeira página do guia</a> mostra onde colocar.',
        ),
        propsTable(theme.name, theme.props),
      ),
      id: componentId(theme.name),
    },
    ...[...components].sort((a, b) => a.name.localeCompare(b.name, 'en')).map(componentSection),
    {
      ...section(
        l('Accepted values', 'Valores aceitos'),
        p(
          'The names the tables use as a type, with the values each one takes.',
          'Os nomes que as tabelas usam como tipo, com os valores que cada um aceita.',
        ),
        table(
          l('Accepted values', 'Valores aceitos'),
          [l('Type', 'Tipo'), l('Values', 'Valores')],
          Object.entries(values)
            .sort(([a], [b]) => a.localeCompare(b, 'en'))
            .map(([name, accepted]) => [`<code>${name}</code>`, accepted.map((value) => `<code>${value}</code>`).join(', ')]),
        ),
        p(
          '<code>IconName</code> is the name of an icon: the <a href="/packages/ui-icons/#demo">icon explorer</a> shows them all.',
          '<code>IconName</code> é o nome de um ícone: o <a href="/packages/ui-icons/#demo">explorador de ícones</a> mostra todos.',
        ),
      ),
      id: VALUES_ID,
    },
  ],
};
