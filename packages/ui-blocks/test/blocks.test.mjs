import { readFileSync, readdirSync } from 'node:fs';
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
    const [banner, order] = css.split('\n');
    expect(banner).toMatch(/^\/\*! @tupik\/ui-blocks \d+\.\d+\.\d+ \| MIT \*\/$/);
    expect(order).toBe('@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;');
    expect(css).toContain('@layer tk.components {');
  });

  it('dist/blocks.min.css é o mesmo CSS minificado, com a licença', () => {
    const css = readFileSync(join(PACKAGE_ROOT, 'dist', 'blocks.css'), 'utf8');
    const min = readFileSync(join(PACKAGE_ROOT, 'dist', 'blocks.min.css'), 'utf8');
    expect(min.startsWith('/*! @tupik/ui-blocks ')).toBe(true);
    expect(min.length).toBeLessThan(css.length * 0.85);
    expect(min).toContain('.hold-confirm');
    expect(min).not.toMatch(/\/\*(?!!)/);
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

describe('peças de aplicativo (src/app.css)', () => {
  const appCss = readFileSync(join(PACKAGE_ROOT, 'src', 'app.css'), 'utf8');

  it('blocos novos estão no índice, na categoria certa', () => {
    const indice = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'blocks', 'index.json'), 'utf8'));
    const categoria = Object.fromEntries(indice.map((b) => [b.id, b.category]));
    const esperado = {
      'auth-verify-code': 'auth', 'auth-forgot-password': 'auth', 'auth-check-email': 'auth', 'auth-two-factor': 'auth',
      'account-menu': 'account', 'account-sessions': 'account', 'org-switcher': 'account',
      'activity-feed': 'activity', 'chat-thread': 'activity', 'notification-center': 'activity',
      'kanban-board': 'data', 'table-filters': 'data',
      'hold-to-confirm': 'interactions', 'undo-toast': 'interactions', 'file-upload': 'interactions',
    };
    for (const [id, cat] of Object.entries(esperado)) expect(categoria[id], id).toBe(cat);
  });

  it('templates de conta, confirmação e caixa de entrada existem nas duas línguas', () => {
    for (const nome of ['account.html', 'verify.html', 'inbox.html']) {
      for (const pasta of ['templates', 'templates/pt-BR']) {
        expect(readFileSync(join(PACKAGE_ROOT, pasta, nome), 'utf8'), `${pasta}/${nome}`).toContain('<main');
      }
    }
  });

  it('classes do app.css saem no dist e valem na validação', () => {
    const { classes } = carregarClasses(PACKAGE_ROOT);
    const dist = readFileSync(join(PACKAGE_ROOT, 'dist', 'classes.txt'), 'utf8').split('\n');
    for (const cls of ['kanban', 'kanban-card', 'chat-bubble', 'chat-message-own', 'chat-composer', 'notification-list', 'feed', 'hold-confirm', 'undo-timer']) {
      expect(classes.has(cls), cls).toBe(true);
      expect(dist, cls).toContain(cls);
    }
    expect(readFileSync(join(PACKAGE_ROOT, 'dist', 'blocks.css'), 'utf8')).toContain('.hold-confirm');
  });

  it('só tokens: nenhuma cor fixa no app.css', () => {
    const semComentario = appCss.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(semComentario).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(/);
  });

  it('toda animação tem o seu bloco de menos movimento', () => {
    const reduzido = [...appCss.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');
    for (const cls of ['.hold-confirm', '.undo-timer']) expect(reduzido, cls).toContain(cls);
  });
});

describe('validarHtml', () => {
  const classes = new Set(['btn', 'btn-primary']);

  it('aceita classes existentes e links internos com #', () => {
    expect(validarHtml('ok.html', '<a class="btn btn-primary" href="#faq">Ver</a><section id="faq"></section>', classes)).toEqual([]);
  });

  it('barra classe inventada', () => {
    expect(validarHtml('x.html', '<a class="btn-magico">Ver</a>', classes)).toEqual(['x.html: classe inexistente "btn-magico"']);
  });

  it('barra cor fixa em hex, rgb e oklch', () => {
    expect(validarHtml('x.html', '<p style="color: #ff0000">a</p>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<p style="color: rgb(1 2 3)">a</p>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<p style="color: oklch(0.5 0 0)">a</p>', classes).length).toBe(1);
  });

  it('barra id repetido e label sem campo', () => {
    expect(validarHtml('x.html', '<input id="a"><input id="a">', classes)).toEqual(['x.html: id repetido "a"']);
    expect(validarHtml('x.html', '<label for="b">B</label><input id="c">', classes)).toEqual(['x.html: for="b" sem elemento com esse id']);
    expect(validarHtml('x.html', '<label for="c">C</label><input id="c">', classes)).toEqual([]);
  });

  it('barra referência a id que não existe (aria-controls, aria-labelledby, aria-describedby, href="#")', () => {
    expect(validarHtml('x.html', '<button aria-controls="p">A</button>', classes)).toEqual(['x.html: aria-controls="p" sem elemento com esse id']);
    expect(validarHtml('x.html', '<div role="tabpanel" aria-labelledby="t u" id="p"></div><b id="t"></b>', classes)).toEqual([
      'x.html: aria-labelledby="u" sem elemento com esse id',
    ]);
    expect(validarHtml('x.html', "<input aria-describedby='h'>", classes)).toEqual(['x.html: aria-describedby="h" sem elemento com esse id']);
    expect(validarHtml('x.html', '<a href="#fim">Ir</a><a href="#">Topo</a>', classes)).toEqual(['x.html: href="#fim" sem elemento com esse id']);
    expect(validarHtml('x.html', '<a href="#fim">Ir</a><p id="fim">Fim</p>', classes)).toEqual([]);
  });

  it('lê atributos com aspas simples', () => {
    expect(validarHtml('x.html', "<a class='btn-magico'>Ver</a>", classes)).toEqual(['x.html: classe inexistente "btn-magico"']);
    expect(validarHtml('x.html', "<p style='color: #f00'>a</p>", classes).length).toBe(1);
  });

  it('barra <style> e cores por nome, mas aceita tokens e currentColor', () => {
    expect(validarHtml('x.html', '<style>p { color: var(--tk-fg) }</style>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<rect fill="white"/>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<p style="border-color: Red">a</p>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<rect fill="var(--tk-primary)" stroke="currentColor"/>', classes)).toEqual([]);
  });

  it('barra aria-label em div ou span sem role', () => {
    expect(validarHtml('x.html', '<div aria-label="5 estrelas"></div>', classes).length).toBe(1);
    expect(validarHtml('x.html', '<div role="img" aria-label="5 estrelas"></div>', classes)).toEqual([]);
  });

  it('barra travessão e meio-travessão', () => {
    expect(validarHtml('x.html', '<p>Um — dois</p>', classes)).toEqual(['x.html: travessão (— ou –) no texto']);
    expect(validarHtml('x.html', '<p>1–2</p>', classes)).toEqual(['x.html: travessão (— ou –) no texto']);
  });
});

/**
 * Tira os comentários HTML de um template do pacote, do `<!--` ao primeiro `-->`, como `/<!--[\s\S]*?-->/g`.
 * Um comentário sem fim fica no texto. Serve para comparar a estrutura, não para limpar HTML de fora.
 */
const semComentarios = (/** @type {string} */ html) => {
  let texto = '';
  let de = 0;
  for (;;) {
    const abre = html.indexOf('<!--', de);
    const fecha = abre === -1 ? -1 : html.indexOf('-->', abre + 4);
    if (fecha === -1) return texto + html.slice(de);
    texto += html.slice(de, abre);
    de = fecha + 3;
  }
};

describe('semComentarios', () => {
  it('tira cada comentário inteiro e deixa o resto', () => {
    expect(semComentarios('<p>a</p><!-- x --><p>b</p>')).toBe('<p>a</p><p>b</p>');
    expect(semComentarios('<!-- um\n<b> -->a<!--dois-->b')).toBe('ab');
    expect(semComentarios('<!-- a --> b --> c')).toBe(' b --> c');
    expect(semComentarios('a <!-- sem fim')).toBe('a <!-- sem fim');
    expect(semComentarios('<!---->x')).toBe('x');
  });
});

describe('templates em inglês e em português', () => {
  /** Sequência de tags com role, type e class: ignora texto, ids e rótulos, que mudam com a língua. */
  const estrutura = (/** @type {string} */ html) =>
    [...semComentarios(html).matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)].map(([, tag, attrs]) => {
      const valor = (/** @type {string} */ nome) => (attrs?.match(new RegExp(`\\s${nome}=(["'])(.*?)\\1`, 's')) ?? [])[2] ?? '';
      return [tag?.toLowerCase(), valor('role'), valor('type'), valor('class')].join('|');
    });
  const pasta = join(PACKAGE_ROOT, 'templates');
  const nomes = readdirSync(pasta).filter((f) => f.endsWith('.html'));

  it.each(nomes)('%s tem a mesma estrutura nas duas línguas', (nome) => {
    const en = estrutura(readFileSync(join(pasta, nome), 'utf8'));
    expect(en.length).toBeGreaterThan(20);
    expect(estrutura(readFileSync(join(pasta, 'pt-BR', nome), 'utf8'))).toEqual(en);
  });
});

describe('o que a tela mostra funciona', () => {
  /** Todos os HTML do pacote: templates nas duas línguas e blocos. */
  const paginas = ['templates', 'templates/pt-BR'].flatMap((pasta) =>
    readdirSync(join(PACKAGE_ROOT, pasta)).filter((f) => f.endsWith('.html')).map((f) => `${pasta}/${f}`),
  );
  const blocos = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'blocks', 'index.json'), 'utf8')).map((/** @type {{file: string}} */ b) => `blocks/${b.file}`);
  const ler = (/** @type {string} */ arquivo) => readFileSync(join(PACKAGE_ROOT, arquivo), 'utf8');

  it.each(paginas.filter((f) => ler(f).includes('class="app-shell"')))('%s: o menu do celular abre uma gaveta com os mesmos links da barra lateral', (arquivo) => {
    const html = ler(arquivo);
    expect(html).toMatch(/<button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" data-open="app-menu"/);
    const gaveta = html.match(/<dialog class="modal drawer drawer-start" id="app-menu"[\s\S]*?<\/dialog>/)?.[0] ?? '';
    const lateral = html.match(/<aside class="sidebar"[\s\S]*?<\/aside>/)?.[0] ?? '';
    const links = (/** @type {string} */ trecho) => trecho.match(/<a class="sidebar-link"[\s\S]*?<\/a>/g) ?? [];
    expect(links(lateral).length).toBeGreaterThan(3);
    expect(links(gaveta)).toEqual(links(lateral));
  });

  it.each([...paginas, ...blocos])('%s: data-open aponta para um dialog da página, e todo atalho mostrado existe', (arquivo) => {
    const html = ler(arquivo);
    for (const [, id] of html.matchAll(/\sdata-open="([^"]+)"/g)) expect(html).toMatch(new RegExp(`<dialog[^>]*\\sid="${id}"`));
    expect(html).not.toContain('<kbd>/</kbd>');
    if (html.includes('Ctrl K')) expect(html).toContain('data-hotkey="mod+k"');
  });

  it.each([...paginas, ...blocos].filter((f) => ler(f).includes('class="chat"')))('%s: role="log" fica em volta da lista de mensagens, não nela', (arquivo) => {
    expect(ler(arquivo)).toMatch(/role="log"[^>]*>\s*<ol class="chat">/);
    expect(ler(arquivo)).not.toMatch(/<ol[^>]*role="log"/);
  });

  it.each([...paginas, ...blocos].filter((f) => ler(f).includes('table-wrap')))('%s: a tabela que rola para o lado recebe o foco e tem nome', (arquivo) => {
    for (const [tag] of ler(arquivo).matchAll(/<div class="table-wrap"[^>]*>/g)) expect(tag).toMatch(/tabindex="0" role="group" aria-label="[^"]+"/);
  });

  it('carrossel sem avanço automático', () => {
    for (const arquivo of [...paginas, ...blocos]) expect(ler(arquivo), arquivo).not.toMatch(/data-autoplay|<marquee/);
  });
});
