import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { icons } from '../src/icons.mjs';
import { foraDosElementos, indice, sprite, svgAvulso, validarIcone } from '../scripts/build.mjs';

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

describe('foraDosElementos', () => {
  // A forma anterior (um replace global) serve de referência, escrita aqui como split/join com o mesmo padrão: a sobra
  // tem de ser a mesma, byte a byte. O padrão nunca casa com texto vazio, então os dois cortam nos mesmos pontos.
  const referencia = (texto) => texto.split(/<[a-z]+(?:\s+[a-zA-Z][a-zA-Z0-9]*="[^"<>]*")*\s*\/>/).join('');

  it('dá a mesma sobra da forma anterior em todos os ícones', () => {
    for (const icon of icons) expect(foraDosElementos(icon.path), icon.name).toBe(referencia(icon.path));
  });

  it('dá a sobra esperada (e a mesma da forma anterior) em casos de borda', () => {
    /** @type {Array<[string, string]>} */
    const casos = [
      ['', ''],
      ['   ', '   '],
      ['\n<path d="M1 1"/>\n', '\n\n'],
      ['<path d="M1 1"/>texto<circle r="2"/>', 'texto'],
      ['<<path d="M1 1"/>path d="M2 2"/>>', '<path d="M2 2"/>>'],
      ['<pa<path d="M1 1"/>th d="M2 2"/>', '<path d="M2 2"/>'],
      ['<path d="a>b"/>', '<path d="a>b"/>'],
      ["<path d='M1 1'/>", "<path d='M1 1'/>"],
      ['<path d="M1 1">', '<path d="M1 1">'],
      ['</path>', '</path>'],
      ['<path d="M1 1" / >', '<path d="M1 1" / >'],
      // Elemento com conteúdo e fechamento separado: não é autofechado, fica inteiro na sobra.
      ['<div>alert(1)</div>', '<div>alert(1)</div>'],
      ['<path d="M1 1">conteúdo</path>', '<path d="M1 1">conteúdo</path>'],
      ['<path d="\\"/>', ''],
      ['<rect\nwidth="2"\theight="2"\n/>', ''],
    ];
    for (const [caso, sobra] of casos) {
      expect(foraDosElementos(caso), caso).toBe(sobra);
      expect(referencia(caso), caso).toBe(sobra);
    }
  });

  it('não remonta um elemento com o que sobrou: a sobra de um elemento partido segue sendo erro', () => {
    const path = '<pa<path d="M1 1"/>th d="M2 2"/>';
    expect(foraDosElementos(path)).toBe('<path d="M2 2"/>');
    expect(validarIcone({ name: 'teste', category: 'interface', tags: ['x'], path })).toContain('teste: marcação inválida perto de "<path d="M2 2"/>"');
  });
});
