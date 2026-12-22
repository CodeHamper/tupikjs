import { attr, l } from './helpers.mjs';

const doc = 'loading';

export default [
  {
    id: 'loading', doc, base: ['.loading'], variants: ['loading-inline', 'loading-overlay'], parts: ['loading-region'],
    name: l('Loading state', 'Estado de carregamento'),
    description: l(
      'The loading state of a region: a ring and a visible text in one element. `loading-inline` sits in a line of text and `loading-overlay` covers content that is being refreshed, inside a `.loading-region`.',
      'O estado de carregamento de uma região: um anel e um texto visível num elemento só. `loading-inline` fica na linha do texto e `loading-overlay` cobre um conteúdo que está sendo atualizado, dentro de uma `.loading-region`.',
    ),
    a11y: [
      l('Put `role="status"` on it and write what is loading as text; the ring is drawn by CSS and is not read.', 'Coloque `role="status"` nele e escreva em texto o que está carregando; o anel é desenhado pelo CSS e não é lido.'),
      l('A status region is announced when its text changes: keep the element on the page and change the text, or insert the text after the element.', 'Uma região de status é anunciada quando o texto dela muda: mantenha o elemento na página e troque o texto, ou insira o texto depois do elemento.'),
      l('Mark the region with `aria-busy="true"` while it loads. The overlay only covers the pointer: put `inert` on the content under it so the keyboard does not reach it, and take both out at the end.', 'Marque a região com `aria-busy="true"` enquanto carrega. A cobertura só bloqueia o ponteiro: coloque `inert` no conteúdo embaixo para o teclado não chegar nele, e tire os dois no fim.'),
      l('Under `prefers-reduced-motion` the ring stays still; the text says that it is loading.', 'Com `prefers-reduced-motion` o anel fica parado; é o texto que diz que está carregando.'),
    ],
    do: [
      l('Name what is loading ("Loading invoices…"), and replace it with the content, an empty state or an error.', 'Diga o que está carregando ("Carregando cobranças…") e troque pelo conteúdo, por um estado vazio ou por um erro.'),
      l('Set `--loading-min` to the height of the content on its way, so the page does not jump.', 'Ajuste `--loading-min` para a altura do conteúdo que vai chegar, para a página não pular.'),
    ],
    dont: [
      l('Do not cover a whole page; the text people came to read can show first.', 'Não cubra a página inteira; o texto que a pessoa veio ler pode aparecer antes.'),
      l('Do not use it for a list or a table with a known shape (use `.skeleton`) or a wait with a known amount (use `.progress`).', 'Não use para lista ou tabela de forma conhecida (use `.skeleton`) nem para espera com quantidade conhecida (use `.progress`).'),
    ],
  },
  {
    id: 'loading-bar', doc, base: ['.loading-bar'], modifiers: ['loading-bar-local'],
    name: l('Loading bar', 'Barra de carregamento'),
    description: l(
      'A thin bar on the top edge of the window while a page or a view loads. It shows only after `--loading-delay` (150ms), so a fast load does not flash. `loading-bar-local` puts it on the top edge of a `.loading-region`.',
      'Uma barra fina na borda de cima da janela enquanto uma página ou tela carrega. Só aparece depois de `--loading-delay` (150ms), então um carregamento rápido não pisca. `loading-bar-local` a coloca na borda de cima de uma `.loading-region`.',
    ),
    a11y: [
      l('Write `role="progressbar"` with an `aria-label` ("Loading page") and no `aria-valuenow`: the amount is unknown.', 'Escreva `role="progressbar"` com `aria-label` ("Carregando a página") e sem `aria-valuenow`: a quantidade é desconhecida.'),
      l('While idle, keep the `hidden` attribute on it: it leaves the screen and the accessibility tree. It takes no focus and is not a live region, so showing it interrupts nothing.', 'Parada, mantenha nela o atributo `hidden`: ela sai da tela e da árvore de acessibilidade. Não recebe foco nem é região viva, então aparecer não interrompe nada.'),
      l('Under `prefers-reduced-motion` it is a still, full bar.', 'Com `prefers-reduced-motion` é uma barra cheia e parada.'),
    ],
    do: [l('Remove `hidden` when the wait starts and put it back when it ends, fails or is canceled.', 'Tire o `hidden` quando a espera começa e devolva quando ela termina, falha ou é cancelada.')],
    dont: [l('Do not keep more than one on the window, and do not use it for a wait with a known amount; that is `.progress`.', 'Não mantenha mais de uma na janela, nem use para espera com quantidade conhecida; isso é `.progress`.')],
  },
];
