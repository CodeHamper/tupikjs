// Build do @tupik/ui-motion, sem dependências.
// Junta as partes de src/css/ numa camada (tk.motion) e grava dist/:
//   motion.css / motion.min.css      entradas, scroll, micro-movimentos (camada tk.motion)
//   view-transitions.css (+ .min)    transições entre páginas (opt-in, fora de camada)
//   motion.js                        comportamento (IntersectionObserver, marquee, contadores)
//
//   node scripts/build.mjs

import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');

// A ordem declara as camadas do @tupik/ui e põe tk.motion antes de tk.utilities:
// utilitários escritos pelo dono ainda vencem a animação no empate.
export const LAYER_ORDER = '@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;';

// Ordem importa: o que vem depois ganha no empate.
const CSS_PARTS = ['00-base.css', '01-entrances.css', '02-scroll.css', '03-micro.css'];

/** @param {string} css */
export function minify(css) {
  return css
    .replace(/\/\*(?!!)[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();
}

/** Monta os arquivos a partir do src (sem gravar), para build e testes. */
export async function buildMotion() {
  const parts = await Promise.all(CSS_PARTS.map((f) => readFile(path.join(src, 'css', f), 'utf8')));
  const css = `/*! @tupik/ui-motion */\n${LAYER_ORDER}\n\n@layer tk.motion {\n${parts.join('\n')}\n}\n`;
  const view = await readFile(path.join(src, 'view-transitions.css'), 'utf8');
  const js = await readFile(path.join(src, 'motion.js'), 'utf8');
  return {
    css,
    minCss: minify(css),
    view: `/*! @tupik/ui-motion: transições entre páginas */\n${view}`,
    minView: minify(view),
    js,
  };
}

export async function build() {
  const out = await buildMotion();
  await mkdir(dist, { recursive: true });
  await writeFile(path.join(dist, 'motion.css'), out.css);
  await writeFile(path.join(dist, 'motion.min.css'), out.minCss);
  await writeFile(path.join(dist, 'view-transitions.css'), out.view);
  await writeFile(path.join(dist, 'view-transitions.min.css'), out.minView);
  await copyFile(path.join(src, 'motion.js'), path.join(dist, 'motion.js'));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await build();
  console.log('ui-motion: dist/ atualizado');
}
