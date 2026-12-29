import { l, type Localized } from '../i18n';
import { uiManifest, type UiManifestComponent } from './manifest';
import type { UiSection } from './types';

/**
 * A seção "Contrato dos componentes" das páginas do Tupik UI, escrita a partir do manifesto do pacote.
 * Cada componente tem sempre as mesmas partes, na mesma ordem: descrição, variantes e estados, atributos,
 * acessibilidade, uso e tokens. O que não se aplica é dito, não omitido.
 */

/** Âncora da seção: /ui/docs/<slug>/#contract (o manifesto aponta para ela). */
export const CONTRACT_SECTION_ID = 'contract';

const TITLE = l('Component contract', 'Contrato dos componentes');

/** Os subtítulos de cada componente, na ordem em que aparecem. */
export const CONTRACT_HEADINGS: readonly Localized[] = [
  l('Variants and states', 'Variantes e estados'),
  l('Attributes', 'Atributos'),
  l('Accessibility', 'Acessibilidade'),
  l('Usage', 'Uso'),
  l('Tokens', 'Tokens'),
];

/** O script de cada componente que não usa o `ui.js`. */
const SCRIPTS: Readonly<Record<string, string>> = { 'data-table': '@tupik/ui/js/data' };

const ROLES: Readonly<Record<string, Localized>> = {
  base: l('base', 'base'),
  variant: l('variant', 'variante'),
  size: l('size', 'tamanho'),
  modifier: l('modifier', 'modificador'),
  part: l('part', 'parte'),
  state: l('state class', 'classe de estado'),
};

type Key = 'en' | 'pt';

const code = (text: string): string => `\`${text}\``;
/** Dentro de uma célula de tabela a barra vertical separa colunas; a sequência de barras antes dela fica ímpar. */
const cell = (text: string): string =>
  text.replace(/(\\*)\|/g, (match, slashes: string) => (slashes.length % 2 === 0 ? `${slashes}\\|` : match));
const codeList = (items: readonly string[]): string => items.map(code).join(', ');

/** Os componentes do manifesto documentados numa página, na ordem do manifesto (por id). */
export function contractComponents(slug: string): readonly UiManifestComponent[] {
  return uiManifest.components.filter((component) => component.doc.slug === slug);
}

function componentMarkdown(component: UiManifestComponent, k: Key): string {
  const t = (en: string, pt: string): string => (k === 'en' ? en : pt);
  const heading = (index: number): string => `#### ${CONTRACT_HEADINGS[index]?.[k] ?? ''}`;
  const none = t('None.', 'Nenhum.');
  const lines: string[] = [`### ${component.name[k]}`, ''];
  const script = code(SCRIPTS[component.id] ?? 'ui.js');

  const where = [
    code(component.selector),
    codeList(component.files.map((file) => `src/${file}`)),
    component.script ? t(`behavior needs ${script}`, `o comportamento precisa do ${script}`) : t('CSS only', 'só CSS'),
  ];
  lines.push(where.join(' · '), '', component.description[k], '');

  lines.push(heading(0), '');
  const rows = [
    ...(component.selectors ?? []).map((entry) => ({ name: entry.selector, role: ROLES['base']?.[k] ?? 'base', states: entry.states })),
    ...component.classes.map((entry) => ({ name: `.${entry.name}`, role: ROLES[entry.role]?.[k] ?? entry.role, states: entry.states })),
  ];
  lines.push(
    `| ${t('Selector', 'Seletor')} | ${t('Role', 'Papel')} | ${t('States styled', 'Estados com estilo')} |`,
    '| --- | --- | --- |',
    ...rows.map((row) => `| ${cell(code(row.name))} | ${row.role} | ${row.states.length > 0 ? cell(codeList(row.states)) : '-'} |`),
    '',
  );

  lines.push(heading(1), '');
  if (component.attributes.length === 0) lines.push(none, '');
  else {
    lines.push(
      `| ${t('Attribute', 'Atributo')} | ${t('On', 'Em')} | ${t('Read by', 'Lido por')} | ${t('Effect', 'Efeito')} |`,
      '| --- | --- | --- | --- |',
      ...component.attributes.map(
        (attribute) =>
          `| ${cell(code(attribute.name))} | ${cell(code(attribute.on))} | ${attribute.styled ? 'CSS' : script} | ${cell(attribute.description[k])} |`,
      ),
      '',
    );
  }

  lines.push(heading(2), '');
  if (component.accessibility.applicable) lines.push(...component.accessibility.notes.map((note) => `- ${note[k]}`), '');
  else lines.push(component.accessibility.reason[k], '');

  lines.push(heading(3), '');
  lines.push(
    ...component.usage.do.map((rule) => `- **${t('Do', 'Faça')}:** ${rule[k]}`),
    ...component.usage.dont.map((rule) => `- **${t("Don't", 'Não faça')}:** ${rule[k]}`),
    '',
  );

  lines.push(heading(4), '');
  lines.push(component.tokens.length > 0 ? codeList(component.tokens) : none, '');
  if (component.customProperties.length > 0) {
    lines.push(`${t('Custom properties read by its rules', 'Propriedades próprias lidas pelas regras')}: ${codeList(component.customProperties)}`, '');
  }
  return lines.join('\n');
}

function contractMarkdown(components: readonly UiManifestComponent[], k: Key): string {
  const intro =
    k === 'en'
      ? `The contract of each component on this page, from the package manifest ([manifest.json](${uiManifest.links['manifest'] ?? ''})). Classes, states, tokens and custom properties are read from the CSS of \`@tupik/ui\` ${uiManifest.package.version}; the roles, the accessibility notes and the usage rules are written next to the code and checked against it in the build.`
      : `O contrato de cada componente desta página, a partir do manifesto do pacote ([manifest.json](${uiManifest.links['manifest'] ?? ''})). Classes, estados, tokens e propriedades próprias são lidos do CSS do \`@tupik/ui\` ${uiManifest.package.version}; os papéis, as notas de acessibilidade e as regras de uso são escritos ao lado do código e conferidos contra ele no build.`;
  return [intro, '', ...components.map((component) => componentMarkdown(component, k))].join('\n');
}

/** A seção de contrato de uma página, ou undefined quando o manifesto não tem componente para ela. */
export function contractSection(slug: string): UiSection | undefined {
  const components = contractComponents(slug);
  if (components.length === 0) return undefined;
  return {
    id: CONTRACT_SECTION_ID,
    title: TITLE,
    blocks: [{ kind: 'md', text: l(contractMarkdown(components, 'en'), contractMarkdown(components, 'pt')) }],
  };
}
