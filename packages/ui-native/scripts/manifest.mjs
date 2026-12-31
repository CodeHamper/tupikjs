// Manifest of @tupik/ui-native: one JSON with the components, their props, the tokens and the links, for tools and
// agents. Props, types, defaults and descriptions are read from the TypeScript source; the written contract comes from
// specs/components.mjs. A component without a spec, a spec without a component or a prop without a description fails.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { components as specs } from '../specs/components.mjs';
import { resolveTokens } from './tokens.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');

/** Version of the format: goes up when a field changes meaning or goes away. */
export const MANIFEST_FORMAT = 1;

/** Props whose job is the same everywhere. */
const COMMON = {
  children: 'Content.',
  style: 'Style of the outer view: margins, `flex`, `alignSelf`.',
  testID: 'Identifier for tests.',
  ref: 'Ref of the native component.',
  disabled: 'Blocks the press and fades the control.',
};

function createProgram() {
  const config = ts.readConfigFile(path.join(root, 'tsconfig.build.json'), ts.sys.readFile);
  const { options, fileNames } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  return ts.createProgram(fileNames, options);
}

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** `extends Omit<TextInputProps, ...>`: name of the React Native props a component also takes. */
function inheritedOf(declaration) {
  if (declaration === undefined || !ts.isInterfaceDeclaration(declaration)) return undefined;
  return declaration.heritageClauses?.[0]?.getText().match(/\b(?:Native)?(Text(?:Input)?Props)\b/)?.[1];
}

/** Default of each prop, from the parameters of the component function. */
function defaultsOf(sourceFile, name) {
  const defaults = {};
  for (const statement of sourceFile.statements) {
    if (!ts.isFunctionDeclaration(statement) || statement.name?.text !== name) continue;
    const parameter = statement.parameters[0]?.name;
    if (parameter === undefined || !ts.isObjectBindingPattern(parameter)) continue;
    for (const element of parameter.elements) {
      if (element.initializer !== undefined) defaults[(element.propertyName ?? element.name).getText()] = element.initializer.getText();
    }
  }
  return defaults;
}

function propsOf(checker, sourceFile, component) {
  const typeName = `${component}Props`;
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(sourceFile)).find((entry) => entry.name === typeName);
  if (symbol === undefined) throw new Error(`manifest: ${sourceFile.fileName} does not export ${typeName}`);
  const defaults = defaultsOf(sourceFile, component);
  const props = checker
    .getPropertiesOfType(checker.getDeclaredTypeOfSymbol(symbol))
    .map((prop) => ({ prop, own: (prop.declarations ?? []).filter((node) => node.getSourceFile().fileName.startsWith(src)) }))
    .filter(({ own }) => own.length > 0)
    .map(({ prop, own }) => {
      // In a union, one side may declare the prop as `never`: the other one is the contract.
      const declaration = own.find((node) => node.type?.kind !== ts.SyntaxKind.NeverKeyword) ?? own[0];
      const description = oneLine(ts.displayPartsToString(prop.getDocumentationComment(checker))) || COMMON[prop.name];
      if (!description) throw new Error(`manifest: ${typeName}.${prop.name} has no description`);
      return {
        name: prop.name,
        type: oneLine(declaration.type.getText()).replace(/ \| undefined$/, ''),
        required: own.every((node) => node.questionToken === undefined),
        ...(defaults[prop.name] === undefined ? {} : { default: defaults[prop.name] }),
        description,
      };
    });
  return { props, inherits: inheritedOf(symbol.declarations?.[0]) };
}

/** String literals of a union in the order of the source, following the names of other unions. */
function literalsOf(checker, node) {
  if (node === undefined) return [];
  if (ts.isUnionTypeNode(node)) return node.types.flatMap((part) => literalsOf(checker, part));
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return [node.literal.text];
  if (!ts.isTypeReferenceNode(node)) return [];
  let symbol = checker.getSymbolAtLocation(node.typeName);
  if (symbol !== undefined && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
  return literalsOf(checker, symbol?.declarations?.find((declaration) => ts.isTypeAliasDeclaration(declaration))?.type);
}

/** Exported unions of literals (`ButtonVariant`), so a tool knows the accepted values. */
function valuesOf(checker, entry) {
  const out = {};
  for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(entry))) {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    if (!(target.flags & ts.SymbolFlags.TypeAlias)) continue;
    const type = checker.getDeclaredTypeOfSymbol(target);
    if (!type.isUnion() || !type.types.every((part) => part.isStringLiteral())) continue;
    // The checker orders a union by when it met each literal: the order written in the source is the stable one.
    const written = literalsOf(checker, target.declarations?.[0]?.type);
    const values = type.types.map((part) => part.value);
    out[symbol.name] = written.length === values.length ? written : values.sort();
  }
  return out;
}

/** The components the package exports: functions with a capital first letter, except the theme provider. */
function exportedComponents(checker, entry) {
  return checker
    .getExportsOfModule(checker.getSymbolAtLocation(entry))
    .map((symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol))
    .filter((symbol) => symbol.flags & ts.SymbolFlags.Function && /^[A-Z]/.test(symbol.name) && symbol.name !== 'ThemeProvider')
    .map((symbol) => symbol.name);
}

export async function buildManifest() {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const program = createProgram();
  const checker = program.getTypeChecker();
  const entry = program.getSourceFile(path.join(src, 'index.ts'));
  const exported = exportedComponents(checker, entry);
  const named = specs.map((spec) => spec.name);
  const missing = exported.filter((name) => !named.includes(name));
  const unknown = named.filter((name) => !exported.includes(name));
  if (missing.length > 0) throw new Error(`manifest: no spec in specs/components.mjs for ${missing.join(', ')}`);
  if (unknown.length > 0) throw new Error(`manifest: specs/components.mjs describes ${unknown.join(', ')}, which src/index.ts does not export`);

  const components = specs.map(({ file, ...spec }) => {
    const { props, inherits } = propsOf(checker, program.getSourceFile(path.join(src, 'components', file)), spec.name);
    return { ...spec, import: `import { ${spec.name} } from '${pkg.name}';`, ...(inherits ? { inherits } : {}), props };
  });
  const theme = propsOf(checker, program.getSourceFile(path.join(src, 'theme.tsx')), 'ThemeProvider');
  return {
    format: MANIFEST_FORMAT,
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    peerDependencies: pkg.peerDependencies,
    optionalPeers: Object.keys(pkg.peerDependenciesMeta).filter((peer) => pkg.peerDependenciesMeta[peer].optional),
    links: {
      readme: pkg.homepage,
      agents: 'https://github.com/CodeHamper/tupikjs/blob/main/packages/ui-native/AGENTS.md',
      changelog: 'https://github.com/CodeHamper/tupikjs/blob/main/packages/ui-native/CHANGELOG.md',
      web: 'https://tupik.org/ui/',
    },
    theme: { provider: 'ThemeProvider', hook: 'useTheme', props: theme.props },
    values: valuesOf(checker, entry),
    tokens: await resolveTokens(),
    components,
  };
}

/**
 * Text ready for a cell of a GFM table, in one left-to-right pass. A `|` becomes `\|`. A run of backslashes right before a
 * `|` is doubled, so the pipe stays escaped (otherwise `\\|` reads as an escaped backslash followed by a cell break). Any
 * other backslash is left as is: inside a code span it is literal, so doubling it would change what the table shows.
 * @param {string} text
 * @returns {string}
 */
export function cell(text) {
  let out = '';
  let backslashes = 0;
  for (const ch of text) {
    if (ch === '\\') {
      backslashes += 1;
      continue;
    }
    out += ch === '|' ? `${'\\'.repeat(backslashes * 2)}\\|` : `${'\\'.repeat(backslashes)}${ch}`;
    backslashes = 0;
  }
  return out + '\\'.repeat(backslashes);
}

/** The props tables of the README. */
export function propsMarkdown(manifest) {
  const table = (props) =>
    [
      '| Prop | Type | Default | |',
      '| --- | --- | --- | --- |',
      ...props.map(
        (prop) =>
          `| \`${prop.name}\`${prop.required ? ' (required)' : ''} | \`${cell(prop.type)}\` | ${prop.default === undefined ? '' : `\`${cell(prop.default)}\``} | ${cell(prop.description)} |`,
      ),
    ].join('\n');
  const values = Object.entries(manifest.values)
    .filter(([name]) => !['IconName', 'ColorName', 'FontSizeName', 'SpaceStep', 'RadiusName', 'ShadowName', 'ColorScheme'].includes(name))
    .map(([name, list]) => `- \`${name}\`: ${list.map((value) => `\`${value}\``).join(', ')}`);
  return [
    '### ThemeProvider',
    table(manifest.theme.props),
    ...manifest.components.flatMap((component) => [
      `### ${component.name}`,
      `${component.summary} ${component.inherits === undefined ? '' : `Also takes the props of the native \`${component.inherits}\`.`}`.trim(),
      `\`\`\`tsx\n${component.example}\n\`\`\``,
      table(component.props),
    ]),
    '### Accepted values',
    values.join('\n'),
    `\`IconName\` has ${manifest.values.IconName.length} names, the ones of [\`@tupik/ui-icons\`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui-icons): the editor completes them, and the manifest lists them in \`values.IconName\`.`,
  ].join('\n\n');
}
