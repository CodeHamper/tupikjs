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

  it('inclui os ícones comuns com categoria certa e marcação SVG não vazia', () => {
    const esperados = {
      gem: 'commerce',
      apple: 'commerce',
      utensils: 'commerce',
      lightbulb: 'status',
      logout: 'interface',
      'heart-pulse': 'people',
      stethoscope: 'people',
      tooth: 'people',
      dumbbell: 'people',
      glasses: 'people',
      paw: 'nature',
      'pen-signature': 'files',
      'file-signature': 'files',
      'graduation-cap': 'places',
    };
    const porNome = new Map(icons.map((icon) => [icon.name, icon]));
    for (const [nome, categoria] of Object.entries(esperados)) {
      const icon = porNome.get(nome);
      expect(icon, nome).toBeDefined();
      expect(icon.category, nome).toBe(categoria);
      expect(icon.path.trim(), nome).not.toBe('');
      expect(icon.path, nome).toMatch(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/);
    }
    expect(icons.length).toBe(291);
  });

  it('não repete a geometria entre ícones', () => {
    const caminhos = icons.map((icon) => icon.path);
    expect(new Set(caminhos).size).toBe(icons.length);
  });

  it('recusa atributos fora da geometria (eventos, estilo, links e url())', () => {
    const ruins = [
      '<path onload="alert(1)" d="M1 1"/>',
      '<path style="fill:red" d="M1 1"/>',
      '<path filter="url(https://evil.test/f.svg#f)" d="M1 1"/>',
      '<path mask="url(#m)" d="M1 1"/>',
      '<rect href="javascript:alert(1)" width="2" height="2"/>',
      '<path d="M1 1" color="red"/>',
    ];
    for (const path of ruins) expect(validarIcone({ name: 'teste', category: 'interface', tags: ['x'], path }), path).not.toEqual([]);
  });

  it('aceita os atributos de todas as formas permitidas', () => {
    const bons = [
      '<line x1="1" y1="2" x2="3" y2="4"/>',
      '<polyline points="1 2 3 4"/>',
      '<polygon points="1,2 3,4 5,6"/>',
      '<ellipse cx="12" cy="12" rx="4" ry="2"/>',
    ];
    for (const path of bons) expect(validarIcone({ name: 'teste', category: 'interface', tags: ['x'], path }), path).toEqual([]);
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
