import { STATIC, attr, l, na } from './helpers.mjs';

const doc = 'forms';

export default [
  {
    id: 'field', doc, base: ['.field'], parts: ['label', 'label-optional', 'hint', 'field-error', 'field-success', 'field-count'], modifiers: ['field-row'],
    name: l('Field', 'Campo'),
    description: l(
      'The wrapper of one form control: label, control, hint and error message, stacked. `field-row` puts fields side by side.',
      'O invólucro de um controle de formulário: rótulo, controle, dica e mensagem de erro, empilhados. `field-row` coloca campos lado a lado.',
    ),
    attributes: [
      attr('data-field-error', '[data-field-error]', 'Styled like `.field-error`; an empty one is hidden. It is the marker form helpers write the message into.', 'Recebe o estilo de `.field-error`; vazio fica escondido. É o marcador em que os helpers de formulário escrevem a mensagem.'),
      attr('data-error-for="<name>"', '[data-error-for]', 'Same style, for an error message placed away from its field.', 'Mesmo estilo, para uma mensagem de erro colocada longe do campo.'),
      attr('data-error-summary', 'form *', 'Where `TupikUI.setErrors(form, errors)` of `ui.js` lists every message, as text. It is shown, announced and focused.', 'Onde o `TupikUI.setErrors(form, errors)` do `ui.js` lista todas as mensagens, como texto. Ele aparece, é anunciado e recebe o foco.'),
      attr('data-count-for="<id>"', '.field-count', 'With `ui.js`, shows the number of characters of the control with that `id`, as `12/280` when there is a limit.', 'Com o `ui.js`, mostra o número de caracteres do controle com esse `id`, como `12/280` quando há limite.'),
      attr('data-max="<n>"', '.field-count', 'A limit that warns without blocking typing. Without it the limit is the `maxlength` of the control.', 'Um limite que avisa sem impedir a digitação. Sem ele o limite é o `maxlength` do controle.'),
      attr('data-state="near"', '.field-count', 'Set by `ui.js`: `near` from 90% of the limit and `over` above it.', 'Colocado pelo `ui.js`: `near` a partir de 90% do limite e `over` acima dele.'),
    ],
    script: true,
    a11y: [
      l('Link `.field-success` and `.field-count` to the control with `aria-describedby` too; the counter is read when the field receives focus, not at every key.', 'Ligue também `.field-success` e `.field-count` ao controle com `aria-describedby`; o contador é lido quando o campo recebe o foco, não a cada tecla.'),
      l('Every control has a visible `<label>` linked by `for` and `id`.', 'Todo controle tem um `<label>` visível ligado por `for` e `id`.'),
      l('Link the hint and the error text to the control with `aria-describedby`. For errors that arrive later, `TupikUI.setErrors(form, errors)` marks and links them, and `TupikUI.clearErrors(form)` undoes it; your code calls both.', 'Ligue a dica e o texto de erro ao controle com `aria-describedby`. Para erros que chegam depois, `TupikUI.setErrors(form, errors)` marca e liga, e `TupikUI.clearErrors(form)` desfaz; quem chama os dois é o seu código.'),
      l('An empty error element takes no space, so it can stay in the page as the place messages are written to.', 'Um elemento de erro vazio não ocupa espaço, então pode ficar na página como o lugar onde as mensagens são escritas.'),
    ],
    do: [l('Mark what is optional with `.label-optional`.', 'Marque o que é opcional com `.label-optional`.')],
    dont: [l('Do not use the placeholder as the label; it disappears when people type.', 'Não use o placeholder como rótulo; ele some quando a pessoa digita.')],
  },
  {
    id: 'input', doc, base: ['.input', '.select', '.textarea'], sizes: ['input-sm', 'input-lg'],
    name: l('Input, select and textarea', 'Input, select e textarea'),
    description: l(
      'The text controls share one look: `.input` on `<input>`, `.select` on `<select>` and `.textarea` on `<textarea>`.',
      'Os controles de texto dividem a mesma aparência: `.input` em `<input>`, `.select` em `<select>` e `.textarea` em `<textarea>`.',
    ),
    attributes: [
      attr('aria-invalid="true"', '.input, .select, .textarea', 'Error state: danger border and ring. No extra class.', 'Estado de erro: borda e anel de perigo. Sem classe extra.'),
      attr('readonly', '.input', 'Read-only look for a value people can still select and copy.', 'Aparência de somente leitura para um valor que ainda dá para selecionar e copiar.'),
      attr('data-valid="true"', '.input, .select, .textarea', 'A value that was checked and accepted: success border and ring. Say it in a `.field-success` message as well.', 'Um valor conferido e aceito: borda e anel de sucesso. Diga também numa mensagem `.field-success`.'),
    ],
    a11y: [
      l('They are the native controls, so keyboard and screen reader behavior is the browser\'s.', 'São os controles nativos, então o comportamento de teclado e de leitor de tela é o do navegador.'),
      l('The error state comes from `aria-invalid="true"` or from the native `:user-invalid`, never from a class, so the state is announced as well as shown.', 'O estado de erro vem de `aria-invalid="true"` ou do `:user-invalid` nativo, nunca de uma classe, então o estado é anunciado além de mostrado.'),
      l('Focus draws a ring on the control (`:focus`).', 'O foco desenha um anel no controle (`:focus`).'),
    ],
    do: [l('Use the right `type` and `autocomplete` to help the phone keyboard and autofill.', 'Use o `type` e o `autocomplete` certos para ajudar o teclado do celular e o preenchimento automático.')],
    dont: [
      l('Do not change the height with utilities; use `input-sm` or `input-lg`.', 'Não mude a altura com utilitários; use `input-sm` ou `input-lg`.'),
      l('Do not use `disabled` for data people need to copy; use `readonly`.', 'Não use `disabled` para dado que a pessoa precisa copiar; use `readonly`.'),
    ],
  },
  {
    id: 'input-icon', doc, base: ['.input-icon'],
    name: l('Input with icon', 'Input com ícone'),
    description: l('Places an icon inside the start of an input: `<div class="input-icon"><svg/><input class="input"></div>`.', 'Coloca um ícone dentro do começo de um input: `<div class="input-icon"><svg/><input class="input"></div>`.'),
    a11y: na(
      'Not applicable to the wrapper: the icon is decoration (`aria-hidden="true"`) and the input keeps its own label.',
      'Não se aplica ao invólucro: o ícone é decoração (`aria-hidden="true"`) e o input mantém o seu rótulo.',
    ),
    do: [l('Keep a real label; in an icon search box it may be `sr-only`.', 'Mantenha um rótulo real; numa busca com ícone ele pode ser `sr-only`.')],
    dont: [l('Do not make the icon the only hint of what the field is for.', 'Não faça do ícone a única pista do que o campo pede.')],
  },
  {
    id: 'input-group', doc, base: ['.input-group'], parts: ['input-addon'],
    name: l('Input group', 'Grupo de input'),
    description: l('Joins an input with a prefix or suffix (`.input-addon`) into one control.', 'Une um input a um prefixo ou sufixo (`.input-addon`) num só controle.'),
    a11y: [
      l('The addon is plain text outside the input: when it is part of the meaning ("https://", "kg"), reference it with `aria-describedby` or repeat it in the label.', 'O complemento é texto fora do input: quando faz parte do sentido ("https://", "kg"), aponte para ele com `aria-describedby` ou repita no rótulo.'),
    ],
    do: [l('Use it for a fixed unit or prefix.', 'Use para uma unidade ou prefixo fixo.')],
    dont: [l('Do not put a second input inside the same group.', 'Não coloque um segundo input no mesmo grupo.')],
  },
  {
    id: 'checkbox-radio', doc, base: ['.checkbox', '.radio'],
    name: l('Checkbox and radio', 'Checkbox e radio'),
    description: l('The native `<input type="checkbox">` and `<input type="radio">` drawn with the theme, including the indeterminate checkbox.', 'Os `<input type="checkbox">` e `<input type="radio">` nativos desenhados com o tema, incluindo o checkbox indeterminado.'),
    a11y: [
      l('Native inputs: Space toggles, arrow keys move inside a radio group of the same `name`.', 'Inputs nativos: Espaço alterna, as setas andam dentro de um grupo de rádios com o mesmo `name`.'),
      l('Group related options in a `<fieldset>` with a `<legend>`.', 'Agrupe opções relacionadas num `<fieldset>` com `<legend>`.'),
    ],
    do: [l('Wrap the input and its text in a `<label class="choice">` so the text is clickable.', 'Envolva o input e o texto num `<label class="choice">` para o texto ser clicável.')],
    dont: [l('Do not use a checkbox for an immediate setting; that is a `.switch`.', 'Não use checkbox para uma configuração imediata; isso é um `.switch`.')],
  },
  {
    id: 'choice', doc, base: ['.choice'], parts: ['choice-description'],
    name: l('Choice row', 'Linha de opção'),
    description: l('A label row that aligns a checkbox, radio or switch with its text and an optional description.', 'Uma linha de rótulo que alinha um checkbox, radio ou switch com o seu texto e uma descrição opcional.'),
    a11y: na(
      'Not applicable beyond the native label: as a `<label>`, the whole row names and toggles the input inside it.',
      'Não se aplica além do rótulo nativo: como `<label>`, a linha inteira nomeia e alterna o input dentro dela.',
    ),
    do: [l('Use a `<label>` element for the row.', 'Use um elemento `<label>` na linha.')],
    dont: [l('Do not put links or buttons inside the label.', 'Não coloque links nem botões dentro do rótulo.')],
  },
  {
    id: 'choice-card', doc, base: ['.choice-card'],
    name: l('Choice card', 'Cartão de opção'),
    description: l('A selectable card around a radio or checkbox, for plans and delivery options. The checked one gets the highlighted border.', 'Um cartão selecionável em volta de um radio ou checkbox, para planos e opções de entrega. O marcado ganha a borda destacada.'),
    a11y: [
      l('The selection is the native input inside the label, so the state is announced without extra attributes.', 'A seleção é o input nativo dentro do rótulo, então o estado é anunciado sem atributos extras.'),
      l('Group the cards in a `<fieldset>` with a `<legend>`.', 'Agrupe os cartões num `<fieldset>` com `<legend>`.'),
    ],
    do: [l('Keep the input visible inside the card.', 'Mantenha o input visível dentro do cartão.')],
    dont: [l('Do not use it for more than a handful of options; a long list is a `.select`.', 'Não use para mais do que algumas opções; lista longa é um `.select`.')],
  },
  {
    id: 'switch', doc, base: ['.switch'],
    name: l('Switch', 'Interruptor'),
    description: l('An on/off toggle on `<input type="checkbox" role="switch">`.', 'Uma chave liga/desliga em `<input type="checkbox" role="switch">`.'),
    a11y: [
      l('Write `role="switch"` on the checkbox so it is announced as on or off; the class only draws it.', 'Escreva `role="switch"` no checkbox para ele ser anunciado como ligado ou desligado; a classe só desenha.'),
      l('Space toggles it, as in any checkbox.', 'Espaço alterna, como em qualquer checkbox.'),
    ],
    do: [l('Use it for a setting that takes effect immediately.', 'Use para uma configuração que vale na hora.')],
    dont: [l('Do not use it in a form that only applies on submit; use a checkbox.', 'Não use em formulário que só vale ao enviar; use um checkbox.')],
  },
  {
    id: 'range', doc, base: ['.range'],
    name: l('Range', 'Faixa'),
    description: l('The native `<input type="range">` with the theme accent color.', 'O `<input type="range">` nativo com a cor de destaque do tema.'),
    a11y: [
      l('Native slider: arrow keys, Home and End change the value.', 'Controle deslizante nativo: setas, Home e End mudam o valor.'),
      l('Give it a label and show the current value in text (an `<output for="id">` is filled by `ui.js`).', 'Dê um rótulo e mostre o valor atual em texto (um `<output for="id">` é preenchido pelo `ui.js`).'),
    ],
    do: [l('Use it for an approximate value.', 'Use para um valor aproximado.')],
    dont: [l('Do not use it when the exact number matters; use a number input.', 'Não use quando o número exato importa; use um input numérico.')],
  },
  {
    id: 'form-section', doc, base: ['.form-section'], parts: ['form-section-title', 'form-section-description', 'form-actions'],
    name: l('Form section', 'Seção de formulário'),
    description: l('A block of a settings form with a title and description on the side, and `.form-actions` for the buttons at the end.', 'Um bloco de um formulário de configurações com título e descrição ao lado, e `.form-actions` para os botões no fim.'),
    a11y: STATIC,
    do: [l('Put the primary button last in `.form-actions`, one per form.', 'Coloque o botão primário por último em `.form-actions`, um por formulário.')],
    dont: [l('Do not split one topic across several sections.', 'Não divida um mesmo assunto em várias seções.')],
  },
];
