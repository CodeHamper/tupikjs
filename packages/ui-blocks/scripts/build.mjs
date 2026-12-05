// @ts-check
// Valida o pacote (templates, blocos e index.json) e gera o CSS dos padrões de
// marketing: copia src/blocks.css para dist/blocks.css e lista as classes em
// dist/classes.txt. Os blocos/templates HTML são o conteúdo, sem geração.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PACKAGE_ROOT, validarPacote } from '../src/validate.mjs';

/** Classes definidas no blocks.css (sem comentários nem os falsos positivos de data URI SVG). @param {string} css @returns {string[]} */
export function classesDoBlocksCss(css) {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("data:[^"]*"\)/g, '');
  const encontradas = new Set();
  for (const m of limpo.matchAll(/\.([a-z][a-z0-9-]*)/g)) encontradas.add(m[1] ?? '');
  return [...encontradas].sort();
}

/** Só roda quando executado direto; o teste importa validarPacote. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const erros = validarPacote(PACKAGE_ROOT);
  if (erros.length > 0) {
    console.error(`ui-blocks: ${erros.length} problema(s):\n  ${erros.join('\n  ')}`);
    process.exit(1);
  }
  const css = readFileSync(join(PACKAGE_ROOT, 'src', 'blocks.css'), 'utf8');
  const classes = classesDoBlocksCss(css);
  const dist = join(PACKAGE_ROOT, 'dist');
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'blocks.css'), `@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;\n\n@layer tk.components {\n${css}\n}\n`);
  writeFileSync(
    join(dist, 'classes.txt'),
    `# @tupik/ui-blocks: classes dos padrões de marketing (gerado pelo build a partir de src/blocks.css).\n${classes.join('\n')}\n`,
  );
  console.log(`ui-blocks: templates e blocos validados; dist/blocks.css (${classes.length} classes)`);
}
