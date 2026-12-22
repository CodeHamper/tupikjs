#!/usr/bin/env node
// Copies what the docs site shows of @tupik/ui-native (packages/ui-native) to one committed JSON: the components with
// their props, types, defaults and usage rules, from the manifest of the package, and the text of its AGENTS.md. The
// site renders /docs/ui-native/reference/ and /docs/ui-native/agents/ from it, so its build does not need the package.
//
// The version of the package, its tokens and the names of the icons stay out: the pages do not show them, and a release
// or a new colour would make the file out of date for nothing.
//
//   node scripts/build-ui-native-reference.mjs           write apps/docs/src/data/content/ui-native/reference.generated.json
//   node scripts/build-ui-native-reference.mjs --check   exit 1 when the file is missing or out of date
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest } from '../packages/ui-native/scripts/manifest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const AGENTS = join(ROOT, 'packages/ui-native/AGENTS.md');
export const OUTPUT = join(ROOT, 'apps/docs/src/data/content/ui-native/reference.generated.json');

/** Unions no prop takes by name: long lists of tokens and icons. */
const LEFT_OUT = new Set(['IconName', 'ColorName', 'FontSizeName', 'SpaceStep', 'ShadowName']);

const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll('\\|', '|'));

/**
 * The Markdown AGENTS.md uses, as data: `##` sections with paragraphs, flat lists, tables and fenced code. Anything
 * else fails here, so a new kind of block cannot reach the site as raw text.
 */
export function parseRules(markdown) {
  const lines = markdown.split('\n');
  const intro = [];
  const sections = [];
  let blocks = intro;
  let at = 0;
  const fail = (reason) => {
    throw new Error(`AGENTS.md:${at + 1}: ${reason}. Teach scripts/build-ui-native-reference.mjs and the page to show it.`);
  };
  /** A line that starts a block, or none: the text before it ends there. */
  const breaks = (line) => line === undefined || /^\s*(?:$|- |\d+\. |\||#|```)/.test(line);
  /** The text at `at`, with the lines that continue it. */
  const paragraph = (first) => {
    const text = [first];
    at += 1;
    while (!breaks(lines[at])) text.push(lines[at++].trim());
    return text.join(' ');
  };
  while (at < lines.length) {
    const line = lines[at];
    if (line.trim() === '' || (at === 0 && line.startsWith('# '))) at += 1;
    else if (line.startsWith('## ')) {
      blocks = [];
      sections.push({ title: line.slice(3).replace(/^\d+\. /, ''), blocks });
      at += 1;
    } else if (line.startsWith('```')) {
      const end = lines.indexOf('```', at + 1);
      if (end === -1) fail('code block with no end');
      blocks.push({ kind: 'code', code: lines.slice(at + 1, end).join('\n') });
      at = end + 1;
    } else if (line.startsWith('|')) {
      const rows = [];
      while (at < lines.length && lines[at].startsWith('|')) rows.push(cells(lines[at++]));
      const [head, , ...body] = rows;
      blocks.push({ kind: 'table', head, rows: body });
    } else if (/^(?:- |\d+\. )/.test(line)) {
      const marker = line.startsWith('- ') ? /^- / : /^\d+\. /;
      const items = [];
      while (at < lines.length && marker.test(lines[at])) items.push(paragraph(lines[at].replace(marker, '')));
      blocks.push({ kind: 'list', ordered: !line.startsWith('- '), items });
    } else if (/^[A-Za-z`*]/.test(line)) blocks.push({ kind: 'p', text: paragraph(line) });
    else fail('kind of block the site does not know');
  }
  return { intro, sections };
}

/** The text of the generated file, from the package sources as they are now. */
export async function referenceText() {
  const { theme, components, values } = await buildManifest();
  const data = {
    theme: { name: theme.provider, props: theme.props },
    components: components.map(({ name, summary, use, avoid, accessibility, example, inherits, props }) => ({
      name,
      summary,
      use,
      avoid,
      accessibility,
      example,
      ...(inherits === undefined ? {} : { inherits }),
      props,
    })),
    values: Object.fromEntries(Object.entries(values).filter(([name]) => !LEFT_OUT.has(name))),
    rules: parseRules(readFileSync(AGENTS, 'utf8')),
  };
  return `${JSON.stringify(data, null, 2)}\n`;
}

async function main(argv) {
  const contents = await referenceText();
  const name = relative(ROOT, OUTPUT);
  if (argv.includes('--check')) {
    if (existsSync(OUTPUT) && readFileSync(OUTPUT, 'utf8') === contents) return 0;
    console.error(`${name} is out of date: run node scripts/build-ui-native-reference.mjs`);
    return 1;
  }
  writeFileSync(OUTPUT, contents);
  console.log(`wrote ${name} (${contents.length} bytes)`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
