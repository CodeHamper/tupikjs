// Build do @tupik/ui-charts, sem dependências.
// Junta os módulos de src/ (imports relativos de uma linha) num único dist/charts.js para o site
// carregar com <script type="module" src="/ui/assets/charts.js">. Copia o CSS para dist/charts.css.
//
//   node scripts/build.mjs   build único
//
// Também exporta buildCharts() para os testes lerem o resultado sem depender do dist/.

import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** Único formato de import aceito em src/: import { a, b } from './arquivo.js'; numa linha. */
const IMPORT = /^import \{[^}]*\} from '(\.{1,2}\/[^']+)';$/;
/** Linhas de export que somem no bundle (export { ... } e export {}). */
const EXPORT_LIST = /^export \{[^}]*\};?$/;

/**
 * Módulos de src/ em ordem de dependência (dependências primeiro).
 * @param {string} entry
 * @returns {string[]}
 */
function moduleOrder(entry) {
  /** @type {string[]} */
  const order = [];
  const seen = new Set();
  /** @param {string} file */
  const visit = (file) => {
    const abs = resolve(file);
    if (seen.has(abs)) return;
    seen.add(abs);
    for (const line of readFileSync(abs, 'utf8').split('\n')) {
      if (!line.startsWith('import ')) continue;
      const match = IMPORT.exec(line);
      if (!match?.[1]) throw new Error(`import fora do formato aceito em ${relative(root, abs)}: ${line}`);
      visit(resolve(dirname(abs), match[1]));
    }
    order.push(abs);
  };
  visit(entry);
  return order;
}

/**
 * Tira imports e marcas de export de um módulo (o nome continua no escopo do bundle).
 * @param {string} abs
 */
function stripModule(abs) {
  const body = readFileSync(abs, 'utf8')
    .split('\n')
    // Sem `// @ts-check` no bundle: os tipos dos módulos não se resolvem depois de juntados.
    .filter((line) => !IMPORT.test(line) && !EXPORT_LIST.test(line) && line.trim() !== '// @ts-check')
    .map((line) => line.replace(/^export (?=(async function|function|class|const|let|var) )/, ''))
    .join('\n');
  if (/^(import|export)\b/m.test(body)) throw new Error(`import/export não removido em ${relative(root, abs)}`);
  return `// ${relative(root, abs)}\n${body}`;
}

/**
 * Bundle ES único a partir de src/charts.js.
 * @returns {string}
 */
export function bundleCharts() {
  const header = `/*! @tupik/ui-charts ${pkg.version} · MIT · sem dependências */\n`;
  return header + moduleOrder(join(root, 'src', 'charts.js')).map(stripModule).join('\n\n') + '\n';
}

/**
 * Gera dist/charts.js e dist/charts.css.
 * @returns {{ js: string, css: string }}
 */
export function buildCharts() {
  const dist = join(root, 'dist');
  mkdirSync(dist, { recursive: true });
  const js = bundleCharts();
  writeFileSync(join(dist, 'charts.js'), js);
  copyFileSync(join(root, 'src', 'charts.css'), join(dist, 'charts.css'));
  return { js, css: readFileSync(join(root, 'src', 'charts.css'), 'utf8') };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildCharts();
  console.log('ui-charts: dist/charts.js e dist/charts.css');
}
