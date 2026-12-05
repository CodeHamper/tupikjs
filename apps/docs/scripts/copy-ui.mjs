#!/usr/bin/env node
// Copia o que os pacotes @tupik/ui* publicam para public/ui/ (servido em tupik.org/ui/):
// o CSS e o JS que o próprio site usa, a lista de classes, o AGENTS.md, os ícones, os blocos e os templates.
// Rode depois do build dos pacotes (o turbo garante: o site depende deles).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const docs = join(dirname(fileURLToPath(import.meta.url)), '..');
const packages = join(docs, '../../packages');
const out = join(docs, 'public/ui');
const assets = join(out, 'assets');

// Sobrescreve no lugar, sem apagar a pasta: o servidor de dev guarda a lista de public/ e dá 404
// para arquivo apagado e recriado enquanto ele roda.
mkdirSync(assets, { recursive: true });

/** [pacote, arquivo dentro do pacote, destino relativo a public/ui]. Ausente = falha (build fora de ordem). */
const files = [
  ['ui', 'dist/tokens.css', 'assets/tokens.css'],
  ['ui', 'dist/ui.css', 'assets/ui.css'],
  ['ui', 'dist/ui.min.css', 'assets/ui.min.css'],
  ['ui', 'dist/ui.js', 'assets/ui.js'],
  ['ui', 'dist/classes.txt', 'assets/classes.txt'],
  ['ui', 'AGENTS.md', 'AGENTS.md'],
  ['ui-motion', 'dist/motion.css', 'assets/motion.css'],
  ['ui-motion', 'dist/motion.js', 'assets/motion.js'],
  ['ui-motion', 'dist/view-transitions.css', 'assets/view-transitions.css'],
  ['ui-charts', 'dist/charts.css', 'assets/charts.css'],
  ['ui-charts', 'dist/charts.js', 'assets/charts.js'],
  ['ui-icons', 'dist/sprite.svg', 'assets/icons.svg'],
  ['ui-icons', 'dist/icons.json', 'assets/icons.json'],
  ['ui-blocks', 'dist/blocks.css', 'assets/blocks.css'],
  ['ui-blocks', 'templates', 'templates'],
  ['ui-blocks', 'blocks', 'blocks'],
];

const missing = [];
for (const [pkg, from, to] of files) {
  const src = join(packages, pkg, from);
  if (!existsSync(src)) {
    missing.push(`${pkg}/${from}`);
    continue;
  }
  cpSync(src, join(out, to), { recursive: true });
}
if (missing.length > 0) {
  console.error(`copy-ui: faltam arquivos (rode o build dos pacotes @tupik/ui*):\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(`copy-ui: ${files.length} itens em public/ui/`);
