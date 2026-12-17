import { attr, l } from './helpers.mjs';

const doc = 'buttons';

export default [
  {
    id: 'button', doc, base: ['.btn'],
    variants: ['btn-primary', 'btn-secondary', 'btn-soft', 'btn-ghost', 'btn-danger', 'btn-inverse', 'btn-link'],
    sizes: ['btn-xs', 'btn-sm', 'btn-lg', 'btn-xl'],
    modifiers: ['btn-block', 'btn-pill', 'btn-icon', 'btn-shine'],
    name: l('Button', 'Botão'),
    description: l(
      'An action or a link styled as one, on `<button>` or `<a>`. Without a variant it is the neutral outlined button; each variant and size only changes variables of the base.',
      'Uma ação, ou um link com aparência de ação, em `<button>` ou `<a>`. Sem variante é o botão neutro com contorno; cada variante e tamanho só troca variáveis da base.',
    ),
    attributes: [
      attr('aria-disabled="true"', '.btn', 'Same look as `disabled` and no pointer events, for links and for buttons that must stay focusable.', 'Mesma aparência de `disabled` e sem eventos de ponteiro, para links e para botões que precisam continuar focáveis.'),
      attr('aria-busy="true"', '.btn', 'Loading: the label turns transparent and a spinner is drawn over it, so the width does not change.', 'Carregando: o rótulo fica transparente e um indicador é desenhado por cima, então a largura não muda.'),
      attr('aria-pressed="true"', '.btn-group > .btn', 'The selected button of a segmented group.', 'O botão selecionado de um grupo segmentado.'),
    ],
    a11y: [
      l('Uses the native element: `<button>` for an action on the page, `<a>` for navigation. No role is added.', 'Usa o elemento nativo: `<button>` para ação na página, `<a>` para navegação. Nenhum papel é acrescentado.'),
      l('Keyboard focus shows a 2px ring (`:focus-visible`).', 'O foco do teclado mostra um anel de 2px (`:focus-visible`).'),
      l('An icon-only button (`btn-icon`) needs an `aria-label`.', 'Botão só com ícone (`btn-icon`) precisa de `aria-label`.'),
      l('`aria-busy="true"` hides the label visually and turns off pointer events; the keyboard can still activate the button, so ignore the action while it loads.', '`aria-busy="true"` esconde o rótulo visualmente e desliga os eventos de ponteiro; o teclado ainda aciona o botão, então ignore a ação enquanto carrega.'),
    ],
    do: [
      l('Write the label as verb + object: "Save changes", "Create invoice".', 'Escreva o rótulo como verbo + objeto: "Salvar alterações", "Criar cobrança".'),
      l('Keep one `btn-primary` per area.', 'Mantenha uma `btn-primary` por área.'),
    ],
    dont: [
      l('Do not recolor a button with `bg-*` utilities; change the brand instead.', 'Não troque a cor do botão com utilitários `bg-*`; mude a marca.'),
      l('Do not use a `<div>` or a `<span>` as a button.', 'Não use `<div>` nem `<span>` como botão.'),
    ],
  },
  {
    id: 'button-group', doc, base: ['.btn-group'],
    name: l('Button group', 'Grupo de botões'),
    description: l('Joins sibling buttons into one segmented control with shared borders.', 'Une botões irmãos num só controle segmentado com bordas compartilhadas.'),
    a11y: [
      l('The group has no role of its own: add `role="group"` and an `aria-label` when the buttons form one control.', 'O grupo não tem papel próprio: acrescente `role="group"` e `aria-label` quando os botões formam um só controle.'),
      l('For a toggle set, mark the selected button with `aria-pressed="true"`; the style comes from the attribute.', 'Num conjunto de alternância, marque o botão selecionado com `aria-pressed="true"`; o estilo vem do atributo.'),
    ],
    do: [l('Group buttons of the same kind and size.', 'Agrupe botões do mesmo tipo e tamanho.')],
    dont: [l('Do not mix a primary and a danger button in the same group.', 'Não misture um botão primário e um de perigo no mesmo grupo.')],
  },
];
