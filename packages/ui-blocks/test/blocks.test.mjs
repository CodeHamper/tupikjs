import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classesDoBlocksCss } from '../scripts/build.mjs';
import { PACKAGE_ROOT, carregarClasses, validarHtml, validarPacote } from '../src/validate.mjs';

describe('pacote de blocos e templates', () => {
  it('passa na validação completa (classes, cores, travessão, índice)', () => {
    expect(validarPacote(PACKAGE_ROOT)).toEqual([]);
  });

  it('reconhece as classes do core', () => {
    const { classes, problemas } = carregarClasses(PACKAGE_ROOT);
    expect(problemas).toEqual([]);
    expect(classes.has('btn-primary')).toBe(true);
    expect(classes.has('bento')).toBe(true);
  });

  it('Task 7: marketing vive no ui-blocks; .reveal/spotlight não existem em nenhum pacote', () => {
    const uiTxt = readFileSync(join(PACKAGE_ROOT, '..', 'ui', 'dist', 'classes.txt'), 'utf8');
    const uiClasses = new Set(uiTxt.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')));
    for (const cls of ['reveal', 'card-spotlight', 'hero', 'display', 'price-card', 'cta-band', 'footer', 'bento']) {
      expect(uiClasses.has(cls), cls).toBe(false);
    }
    const { classes } = carregarClasses(PACKAGE_ROOT);
    // Padrões de marketing reconhecidos via CSS do próprio ui-blocks:
    for (const cls of ['hero', 'display', 'price-card', 'cta-band', 'footer', 'bento']) {
      expect(classes.has(cls), cls).toBe(true);
    }
    expect(classes.has('reveal')).toBe(false);
    expect(classes.has('card-spotlight')).toBe(false);
  });

  it('classes.txt ignora comentários do CSS (sem a classe fantasma "css" do cabeçalho)', () => {
    expect(classesDoBlocksCss('/* ui.css .fantasma */ .real { color: red; } /* .outra */')).toEqual(['real']);
    const txt = readFileSync(join(PACKAGE_ROOT, 'dist', 'classes.txt'), 'utf8');
    const lines = txt.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    expect(lines).not.toContain('css');
    expect(lines).toContain('hero');
  });

  it('dist/blocks.css sai na camada tk.components (utilitários do @tupik/ui continuam ganhando)', () => {
    const css = readFileSync(join(PACKAGE_ROOT, 'dist', 'blocks.css'), 'utf8');
    expect(css.startsWith('@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;')).toBe(true);
    expect(css).toContain('@layer tk.components {');
  });

  it('Task 7 (negativo): bloco fictício com classe inexistente é rejeitado citando arquivo e classe', () => {
    const { classes } = carregarClasses(PACKAGE_ROOT);
    const erros = validarHtml(
      'blocks/ficticio/classe-inventada.html',
      '<section class="hero classe-que-nao-existe"><p class="reveal">Oi</p></section>',
      classes,
    );
    expect(erros).toContain('blocks/ficticio/classe-inventada.html: classe inexistente "classe-que-nao-existe"');
    expect(erros).toContain('blocks/ficticio/classe-inventada.html: classe inexistente "reveal"');
  });
});

describe('validarHtml', () => {
  const classes = new Set(['btn', 'btn-primary']);

  it('aceita classes existentes e links internos com #', () => {
    expect(validarHtml('ok.html', '<a class="btn btn-primary" href="#faq">Ver</a>', classes)).toEqual([]);
  });

  it('barra classe inventada', () => {
    expect(validarHtml('x.html', '<a class="btn-magico">Ver</a>', classes)).toEqual(['x.html: classe inexistente "btn-magico"']);
  });

  it('barra cor fixa em hex, rgb e oklch', () => {
    expect(validarHtml('x.html', '<p style="color: #ff0000">a</p>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<p style="color: rgb(1 2 3)">a</p>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<p style="color: oklch(0.5 0 0)">a</p>', classes).length).toBe(1);
  });

  it('barra travessão e meio-travessão', () => {
    expect(validarHtml('x.html', '<p>Um — dois</p>', classes)).toEqual(['x.html: travessão (— ou –) no texto']);
    expect(validarHtml('x.html', '<p>1–2</p>', classes)).toEqual(['x.html: travessão (— ou –) no texto']);
  });
});
