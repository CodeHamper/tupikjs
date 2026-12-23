import { l } from '../../i18n';
import { loadingBar, loadingInline, loadingOverlay, loadingRegion } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Carregamento: a região com texto, a linha, a cobertura e a barra da página. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

/** O mesmo HTML nos dois temas, lado a lado. */
const themes = (lang: Lang): string => `
<div class="grid-auto">
  <div class="card" data-theme="light">
    <div class="loading" role="status">${lang === 'en' ? 'Loading invoices…' : 'Carregando cobranças…'}</div>
  </div>
  <div class="card" data-theme="dark">
    <div class="loading" role="status">${lang === 'en' ? 'Loading invoices…' : 'Carregando cobranças…'}</div>
  </div>
</div>`;

const page: UiDocPage = {
  slug: 'loading',
  group: 'components',
  order: 16,
  title: l('Loading', 'Carregamento'),
  description: l(
    'The loading state of a region, a line or a page: a ring with visible text and a thin bar on top. CSS only.',
    'O estado de carregamento de uma região, de uma linha ou de uma página: um anel com texto visível e uma barra fina no topo. Só CSS.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Loading state', 'Estado de carregamento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.loading\` is a ring and a visible text in one element. Write what is loading and add \`role="status"\`; the ring is drawn by CSS.

            \`--loading-min\` is the height of the region (8rem by default) and \`--size\` the size of the ring. Use the height of the content that is about to arrive, so the page does not jump.
            `,
            `
            \`.loading\` é um anel e um texto visível, no mesmo elemento. Escreva o que está carregando e acrescente \`role="status"\`; o anel é desenhado pelo CSS.

            \`--loading-min\` é a altura da região (8rem por padrão) e \`--size\` o tamanho do anel. Use a altura do conteúdo que vai chegar, para a página não pular.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both(loadingRegion) },
        { kind: 'md', text: l('The colors come from the tokens, so the same HTML works in both themes:', 'As cores vêm dos tokens, então o mesmo HTML funciona nos dois temas:') },
        { kind: 'example', layout: 'block', html: both(themes) },
      ],
    },
    {
      id: 'inline',
      title: l('In a line', 'Na linha'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.loading-inline` puts a small ring beside the text: next to a field, in a list item, under a form. For a button, use `aria-busy="true"` on the `.btn`.',
            '`.loading-inline` põe um anel pequeno ao lado do texto: junto de um campo, num item de lista, embaixo de um formulário. Num botão, use `aria-busy="true"` no `.btn`.',
          ),
        },
        { kind: 'example', html: both(loadingInline) },
      ],
    },
    {
      id: 'overlay',
      title: l('Over existing content', 'Sobre um conteúdo que já existe'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'When the content is already on screen and is being refreshed, put `.loading-overlay` inside a `.loading-region`. Set `aria-busy="true"` on the region and `inert` on the content: the overlay stops the pointer, and `inert` stops the keyboard. Take both out when the data arrives.',
            'Quando o conteúdo já está na tela e está sendo atualizado, ponha `.loading-overlay` dentro de uma `.loading-region`. Coloque `aria-busy="true"` na região e `inert` no conteúdo: a cobertura bloqueia o ponteiro e o `inert` bloqueia o teclado. Tire os dois quando o dado chegar.',
          ),
        },
        { kind: 'example', layout: 'block', html: both(loadingOverlay) },
      ],
    },
    {
      id: 'bar',
      title: l('Loading bar', 'Barra de carregamento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.loading-bar\` is a thin bar on the top edge of the window, for a page or a view that is loading. Keep one on the page with \`hidden\`; take \`hidden\` out when the wait starts and put it back when it ends, fails or is canceled.

            The bar shows only after \`--loading-delay\` (150ms), so a fast load does not flash. It takes no focus, does not cover the content and is not announced by itself.
            `,
            `
            \`.loading-bar\` é uma barra fina na borda de cima da janela, para uma página ou tela que está carregando. Mantenha uma na página com \`hidden\`; tire o \`hidden\` quando a espera começa e volte a colocá-lo quando ela termina, falha ou é cancelada.

            A barra só aparece depois de \`--loading-delay\` (150ms), então um carregamento rápido não pisca. Ela não recebe foco, não cobre o conteúdo e não é anunciada sozinha.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          code: `<div class="loading-bar" role="progressbar" aria-label="Loading page" id="page-loading" hidden></div>

<script>
  const bar = document.getElementById('page-loading');
  async function openView(url) {
    bar.hidden = false;
    try {
      await render(await fetch(url)); // render: your own function
    } finally {
      bar.hidden = true;
    }
  }
</script>`,
        },
        {
          kind: 'md',
          text: l(
            '`.loading-bar-local` puts the bar on the top edge of a `.loading-region`, and the content under it stays readable:',
            '`.loading-bar-local` põe a barra na borda de cima de uma `.loading-region`, e o conteúdo embaixo continua legível:',
          ),
        },
        { kind: 'example', layout: 'block', html: both(loadingBar) },
      ],
    },
    {
      id: 'choose',
      title: l('Which one to use', 'Qual usar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | The wait | Use |
            | --- | --- |
            | The shape of the content is known: a list, a table, a card | \`skeleton\` |
            | The amount is known: an upload, an import | \`progress\` with \`aria-valuenow\` |
            | A region with no known shape | \`loading\` |
            | One line or one field | \`loading loading-inline\` |
            | Content on screen being refreshed | \`loading loading-overlay\`, or \`loading-bar loading-bar-local\` to keep it readable |
            | A page or a view changing | \`loading-bar\` |
            | A button that was pressed | \`aria-busy="true"\` on the \`btn\` |
            | A ring inside a component of your own | \`spinner\` |
            `,
            `
            | A espera | Use |
            | --- | --- |
            | A forma do conteúdo é conhecida: lista, tabela, cartão | \`skeleton\` |
            | A quantidade é conhecida: envio, importação | \`progress\` com \`aria-valuenow\` |
            | Uma região sem forma conhecida | \`loading\` |
            | Uma linha ou um campo | \`loading loading-inline\` |
            | Conteúdo na tela sendo atualizado | \`loading loading-overlay\`, ou \`loading-bar loading-bar-local\` para continuar legível |
            | Uma página ou tela que muda | \`loading-bar\` |
            | Um botão que foi apertado | \`aria-busy="true"\` no \`btn\` |
            | Um anel dentro de um componente seu | \`spinner\` |
            `,
          ),
        },
      ],
    },
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Say what is loading. "Loading invoices…" helps; a ring alone does not.
            - Every wait ends in content, an empty state or an error with a way to try again.
            - Keep one page bar, with no \`aria-valuenow\`: the amount is unknown.
            - Do not cover a page that people can already read.
            - Under \`prefers-reduced-motion\` the ring and the bar stay still and visible.
            - A loading state does not fix a slow page: measure it and make it faster first.
            `,
            `
            - Diga o que está carregando. "Carregando cobranças…" ajuda; um anel sozinho não.
            - Toda espera termina em conteúdo, em estado vazio ou em erro com uma opção para tentar de novo.
            - Use uma só barra de página, sem \`aria-valuenow\`: a quantidade é desconhecida.
            - Não cubra uma página que a pessoa já consegue ler.
            - Com \`prefers-reduced-motion\` o anel e a barra ficam parados e visíveis.
            - Um estado de carregamento não conserta uma página lenta: meça e otimize antes.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
