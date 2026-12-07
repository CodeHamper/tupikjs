import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { icons } from '../src/icons.mjs';
import { indice, sprite, svgAvulso, validarIcone } from '../scripts/build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATEGORIAS = new Set(['arrows', 'interface', 'security', 'files', 'communication', 'commerce', 'data', 'devices', 'media', 'people', 'status', 'places', 'tools', 'nature', 'development']);

describe('ícones', () => {
  it('têm nome único em kebab-case', () => {
    const nomes = icons.map((i) => i.name);
    expect(new Set(nomes).size).toBe(nomes.length);
    for (const nome of nomes) expect(nome).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
  });

  it('usam categoria conhecida e têm busca (tags)', () => {
    for (const icon of icons) {
      expect(CATEGORIAS.has(icon.category), icon.name).toBe(true);
      expect(icon.tags.length, icon.name).toBeGreaterThan(0);
    }
  });

  it('têm caminhos válidos: só formas de traço, sem cor fixa', () => {
    for (const icon of icons) expect(validarIcone(icon), icon.name).toEqual([]);
  });

  it('o sprite contém um símbolo por ícone, com o id i-<nome>', () => {
    const texto = sprite(icons);
    for (const icon of icons) expect(texto).toContain(`<symbol id="i-${icon.name}" viewBox="0 0 24 24">`);
    expect(texto.match(/<symbol /g)?.length).toBe(icons.length);
  });

  it('o SVG avulso e o índice JSON cobrem todos os ícones', () => {
    const json = JSON.parse(indice(icons));
    expect(json.map((i) => i.name)).toEqual(icons.map((i) => i.name));
    expect(svgAvulso(icons[0]).startsWith('<svg ')).toBe(true);
  });

  it('o build publicado em dist/ bate com a fonte (quando já foi gerado)', () => {
    const sprite = join(root, 'dist/sprite.svg');
    if (!existsSync(sprite)) return;
    const texto = readFileSync(sprite, 'utf8');
    for (const icon of icons) expect(texto).toContain(`id="i-${icon.name}"`);
  });
});
