import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runScene } from './lib/runner.js';
import { renderSvg } from './lib/svg.js';
import { SCENES } from './scenes/index.js';

const EXAMPLES = join(dirname(fileURLToPath(import.meta.url)), '..');

for (const scene of SCENES) {
  const lines = await runScene(scene);
  const file = join(EXAMPLES, scene.name, 'docs', 'terminal.svg');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, renderSvg(`examples/${scene.name}`, lines));
  console.log(`wrote ${file}`);
}
