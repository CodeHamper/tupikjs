// Build do @tupik/ui-motion, sem dependências.
// Junta as partes de src/css/ numa camada (tk.motion) e grava dist/:
//   motion.css / motion.min.css      entradas, scroll, micro-movimentos (camada tk.motion)
//   view-transitions.css (+ .min)    transições entre páginas (opt-in, fora de camada)
//   motion.js                        comportamento: src/motion.js (núcleo) seguido das extensões
//                                    (ponteiro, estado, ícones), num arquivo só
//
//   node scripts/build.mjs

import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from '../../../scripts/css-minify.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');

// A ordem declara as camadas do @tupik/ui e põe tk.motion antes de tk.utilities:
// utilitários escritos pelo dono ainda vencem a animação no empate.
export const LAYER_ORDER = '@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;';

// Ordem importa: o que vem depois ganha no empate.
const CSS_PARTS = [
  '00-base.css',
  '01-entrances.css',
  '02-scroll.css',
  '03-micro.css',
  '04-pointer.css',
  '05-state.css',
  '06-icons.css',
];
// O núcleo vem primeiro: as extensões se registram nele com TupikMotion.use().
const JS_PARTS = ['motion.js', 'motion-pointer.js', 'motion-state.js', 'motion-icons.js'];

/** Monta os arquivos a partir do src (sem gravar), para build e testes. */
export async function buildMotion() {
  const parts = await Promise.all(CSS_PARTS.map((f) => readFile(path.join(src, 'css', f), 'utf8')));
  const css = `/*! @tupik/ui-motion */\n${LAYER_ORDER}\n\n@layer tk.motion {\n${parts.join('\n')}\n}\n`;
  const view = await readFile(path.join(src, 'view-transitions.css'), 'utf8');
  const scripts = await Promise.all(JS_PARTS.map((f) => readFile(path.join(src, f), 'utf8')));
  const js = scripts.join('\n');
  const viewOut = `/*! @tupik/ui-motion: transições entre páginas */\n${view}`;
  return {
    css,
    minCss: minify(css),
    view: viewOut,
    minView: minify(viewOut),
    js,
  };
}

/**
 * Grava via arquivo temporário + rename: builds concorrentes (dois arquivos de teste chamam `build()` em
 * paralelo) nunca expõem um destino truncado a quem lê.
 */
async function writeAtomic(file, data) {
  const temp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(temp, data);
  await rename(temp, file);
}

export async function build() {
  const out = await buildMotion();
  await mkdir(dist, { recursive: true });
  // Tipo das entradas de CSS: o TypeScript 6+ recusa `import '@tupik/ui-motion/css'` de um arquivo sem tipos (TS2882).
  await writeAtomic(path.join(dist, 'css.d.ts'), 'export {};\n');
  await writeAtomic(path.join(dist, 'motion.css'), out.css);
  await writeAtomic(path.join(dist, 'motion.min.css'), out.minCss);
  await writeAtomic(path.join(dist, 'view-transitions.css'), out.view);
  await writeAtomic(path.join(dist, 'view-transitions.min.css'), out.minView);
  await writeAtomic(path.join(dist, 'motion.js'), out.js);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await build();
  console.log('ui-motion: dist/ atualizado');
}
