// The HTML that people and tools copy from AGENTS.md and the README: every class has to exist in this package alone.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildUi } from '../scripts/build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { componentClasses, utilityClasses, scopeClasses } = await buildUi();
const known = new Set([...componentClasses, ...utilityClasses, ...scopeClasses]);

for (const file of ['AGENTS.md', 'README.md']) {
  describe(`${file}: HTML examples`, async () => {
    const text = await readFile(path.join(root, file), 'utf8');
    const blocks = [...text.matchAll(/```html\n([\s\S]*?)```/g)];

    it('has examples', () => {
      expect(blocks.length).toBeGreaterThan(0);
    });

    it.each(blocks.map((block) => [text.slice(0, block.index).split('\n').length, block[1]]))('line %i uses only classes of @tupik/ui', (_line, html) => {
      const used = [...html.matchAll(/\sclass="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/).filter(Boolean));
      expect(used.filter((name) => !known.has(name))).toEqual([]);
    });
  });
}
