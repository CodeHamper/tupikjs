// @ts-check
// Valida o pacote (templates, blocos e index.json) e gera o CSS dos padrões de
// marketing e das peças de aplicativo: junta src/blocks.css e src/app.css em dist/blocks.css (e dist/blocks.min.css) e
// lista as classes em dist/classes.txt. Os blocos/templates HTML são o conteúdo, sem geração.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { minify } from '../../../scripts/css-minify.mjs';
import { CSS_FILES, PACKAGE_ROOT, validarPacote } from '../src/validate.mjs';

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
  const css = CSS_FILES.map((arquivo) => readFileSync(join(PACKAGE_ROOT, 'src', arquivo), 'utf8')).join('\n');
  const classes = classesDoBlocksCss(css);
  const dist = join(PACKAGE_ROOT, 'dist');
  mkdirSync(dist, { recursive: true });
  const pacote = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8'));
  const blocks = `/*! @tupik/ui-blocks ${pacote.version} | MIT */\n@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;\n\n@layer tk.components {\n${css}\n}\n`;
  // Tipo das entradas de CSS: o TypeScript 6+ recusa `import '@tupik/ui-blocks/css'` de um arquivo sem tipos (TS2882).
  writeFileSync(join(dist, 'css.d.ts'), 'export {};\n');
  writeFileSync(join(dist, 'blocks.css'), blocks);
  writeFileSync(join(dist, 'blocks.min.css'), minify(blocks));
  writeFileSync(
    join(dist, 'classes.txt'),
    `# @tupik/ui-blocks: classes dos padrões de marketing (gerado pelo build a partir de src/blocks.css e src/app.css).\n${classes.join('\n')}\n`,
  );
  console.log(`ui-blocks: templates e blocos validados; dist/blocks.css e blocks.min.css (${classes.length} classes)`);
}
