import icons from '@tupik/ui-icons/json';
import { l } from '../../i18n';
import type { UiDocPage } from '../types';

type IconDef = (typeof icons)[number];

/** Galeria pesquisável: um botão por ícone; clique copia o trecho de uso (sprite). Monta-se no build. */
const SPRITE = '/ui/assets/icons.svg';

const snippet = (name: string): string =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="${SPRITE}#i-${name}"/></svg>`;

function galeria(lang: 'en' | 'pt'): string {
  const copiado = lang === 'en' ? 'Copied to the clipboard' : 'Copiado para a área de transferência';
  const busca = lang === 'en' ? 'Search icons, e.g. arrow, user, chart' : 'Buscar ícones, ex.: arrow, user, chart';
  const rotulo = lang === 'en' ? 'Search icons' : 'Buscar ícones';
  const total = lang === 'en' ? `${icons.length} icons. Click one to copy its snippet.` : `${icons.length} ícones. Clique em um para copiar o trecho.`;
  const tiles = icons
    .map(
      (icon: IconDef) =>
        `<button class="card card-compact card-interactive flex flex-col items-center gap-2" type="button" data-icon-name="${icon.name}" data-icon-search="${[icon.name, icon.category, ...icon.tags].join(' ').toLowerCase()}">` +
        `<svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><use href="${SPRITE}#i-${icon.name}"/></svg>` +
        `<span class="text-xs truncate">${icon.name}</span></button>`,
    )
    .join('\n');
  return `
<div class="flex flex-col gap-3" data-icon-gallery data-copied="${copiado}">
  <label class="input-icon">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input class="input" type="search" placeholder="${busca}" aria-label="${rotulo}" data-icon-filter>
  </label>
  <p class="text-sm text-muted" data-icon-count>${total}</p>
  <div class="grid-auto" style="--min: 6.5rem" data-icon-grid>
${tiles}
  </div>
  <p class="text-sm" data-icon-status aria-live="polite"></p>
</div>
<script>
(function () {
  document.querySelectorAll('[data-icon-gallery]').forEach(function (root) {
    var filtro = root.querySelector('[data-icon-filter]');
    var grade = root.querySelector('[data-icon-grid]');
    var contagem = root.querySelector('[data-icon-count]');
    var status = root.querySelector('[data-icon-status]');
    var botoes = Array.prototype.slice.call(grade.querySelectorAll('[data-icon-name]'));
    var total = botoes.length;
    filtro.addEventListener('input', function () {
      var termo = filtro.value.trim().toLowerCase();
      var visiveis = 0;
      botoes.forEach(function (b) {
        var ok = !termo || termo.split(/\\s+/).every(function (p) { return b.dataset.iconSearch.indexOf(p) !== -1; });
        b.hidden = !ok;
        if (ok) visiveis++;
      });
      contagem.textContent = visiveis + ' / ' + total;
    });
    grade.addEventListener('click', function (event) {
      var b = event.target.closest('[data-icon-name]');
      if (!b) return;
      var texto = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="${SPRITE}#i-' + b.dataset.iconName + '"/></svg>';
      var fim = function () { status.textContent = root.dataset.copied + ': ' + b.dataset.iconName; };
      if (navigator.clipboard) navigator.clipboard.writeText(texto).then(fim, fim); else fim();
    });
  });
})();
</script>`;
}

const page: UiDocPage = {
  slug: 'icons',
  group: 'foundations',
  order: 7,
  title: l('Icons', 'Ícones'),
  description: l(
    `${icons.length} stroke icons on a 24 grid, inline or from one sprite, with a searchable gallery.`,
    `${icons.length} ícones de traço numa grade de 24, inline ou a partir de um sprite, com galeria pesquisável.`,
  ),
  sections: [
    {
      id: 'usage',
      title: l('Usage', 'Uso'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The icons are stroke drawings on a 24 by 24 grid. The \`icon\` class sets the stroke, the color (\`currentColor\`) and the size, so an icon always follows the text around it.

            Two ways to use them:

            - **Inline**: copy the shapes you need into the page. No request, no dependency. Best for a few icons.
            - **Sprite**: point \`<use>\` at \`/ui/assets/icons.svg#i-<name>\`. One file serves all icons and the browser caches it. Best for menus, lists and tables.

            Always add \`aria-hidden="true"\` when an icon sits next to text. An icon-only button needs \`aria-label\` on the button.
            `,
            `
            Os ícones são desenhos de traço numa grade de 24 por 24. A classe \`icon\` define o traço, a cor (\`currentColor\`) e o tamanho, então o ícone acompanha o texto ao redor.

            Duas formas de usar:

            - **Inline**: copie para a página as formas que precisar. Sem requisição, sem dependência. Bom para poucos ícones.
            - **Sprite**: aponte o \`<use>\` para \`/ui/assets/icons.svg#i-<nome>\`. Um arquivo serve todos os ícones, e o navegador o guarda em cache. Bom para menus, listas e tabelas.

            Use sempre \`aria-hidden="true"\` quando o ícone acompanha um texto. Um botão só de ícone precisa de \`aria-label\`.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Inline', 'Inline'),
          code: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M20 6 9 17l-5-5"/>
</svg>`,
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('From the sprite', 'Do sprite'),
          code: `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  <use href="/ui/assets/icons.svg#i-check"/>
</svg>

<!-- Outside this site: replace /ui/assets/ with the path where you published dist/sprite.svg -->`,
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-plus"/></svg>
  New project
</button>
<span class="badge badge-success">
  <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-check"/></svg>
  Published
</span>`,
            `
<button class="btn btn-primary">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-plus"/></svg>
  Novo projeto
</button>
<span class="badge badge-success">
  <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-check"/></svg>
  Publicado
</span>`,
          ),
        },
      ],
    },
    {
      id: 'sizes',
      title: l('Sizes and fill', 'Tamanhos e preenchimento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'By default an icon is `1.25em`, so it follows the font size of its parent. Use `icon-sm` (1rem) or `icon-lg` (1.5rem) to fix the size. `icon-fill` fills the shape with the current color, for stars and dots.',
            'Por padrão o ícone mede `1.25em`, acompanhando o tamanho da fonte do pai. Use `icon-sm` (1rem) ou `icon-lg` (1.5rem) para fixar o tamanho. `icon-fill` preenche a forma com a cor atual, para estrelas e pontos.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon icon-lg icon-fill" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>`,
            `
<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon icon-lg" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>
<svg class="icon icon-lg icon-fill" viewBox="0 0 24 24" aria-hidden="true"><use href="/ui/assets/icons.svg#i-star"/></svg>`,
          ),
        },
      ],
    },
    {
      id: 'gallery',
      title: l('Gallery', 'Galeria'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Search by name, category or meaning (try "money" or "chat"). Click an icon to copy its sprite snippet. Names are in English and do not change between languages.',
            'Pesquise por nome, categoria ou significado (teste "money" ou "chat"). Clique em um ícone para copiar o trecho do sprite. Os nomes são em inglês e não mudam entre idiomas.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 760,
          html: l(galeria('en'), galeria('pt')),
        },
      ],
    },
  ],
};

export default page;
