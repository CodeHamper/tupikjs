import { attr, l } from './helpers.mjs';

const doc = 'form-fields';

export default [
  {
    id: 'otp', doc, base: ['.otp'], parts: ['otp-input', 'otp-slots', 'otp-slot', 'otp-separator'], sizes: ['otp-sm'], states: ['is-ready', 'is-active'],
    name: l('One-time code', 'Código de uso único'),
    description: l(
      'A single text input for a numeric code. Without JavaScript it is a spaced monospace field; with `ui.js` the boxes are drawn and the real input stays on top of them, invisible.',
      'Um único input de texto para um código numérico. Sem JavaScript é um campo monoespaçado; com o `ui.js` as casas são desenhadas e o input real fica por cima delas, invisível.',
    ),
    attributes: [
      attr('data-otp', '.otp', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-otp-group="<n>"', '.otp', 'Draws a separator after every n boxes.', 'Desenha um separador a cada n casas.'),
      attr('aria-invalid="true"', '.otp-input', 'Error state on the boxes.', 'Estado de erro nas casas.'),
    ],
    script: true,
    a11y: [
      l('It stays one input: paste, SMS autofill (`autocomplete="one-time-code"`) and screen readers work as in any text field.', 'Continua sendo um input só: colar, preenchimento por SMS (`autocomplete="one-time-code"`) e leitor de tela funcionam como em qualquer campo de texto.'),
      l('The drawn boxes are `aria-hidden`; the input needs its own label or `aria-label`.', 'As casas desenhadas são `aria-hidden`; o input precisa do seu rótulo ou `aria-label`.'),
    ],
    do: [l('Use `type="text"` with `inputmode="numeric"` and `maxlength`.', 'Use `type="text"` com `inputmode="numeric"` e `maxlength`.')],
    dont: [l('Do not use `type="number"`, and do not split the code into several inputs.', 'Não use `type="number"` nem divida o código em vários inputs.')],
  },
  {
    id: 'stepper', doc, base: ['.stepper'], parts: ['stepper-button'],
    name: l('Number stepper', 'Número com botões'),
    description: l('A number input with minus and plus buttons. Without JavaScript the buttons are hidden and the native number field remains.', 'Um input numérico com botões de menos e mais. Sem JavaScript os botões somem e sobra o campo numérico nativo.'),
    attributes: [
      attr('data-stepper', '.stepper', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-step="-1"', '.stepper-button', 'How much the button adds to the value (`-1`, `1`).', 'Quanto o botão soma ao valor (`-1`, `1`).'),
      attr('aria-disabled="true"', '.stepper-button', 'Set by `ui.js` at the minimum or maximum.', 'Colocado pelo `ui.js` no mínimo ou no máximo.'),
    ],
    script: true,
    a11y: [
      l('At a limit the button gets `aria-disabled="true"`, not `disabled`, so keyboard focus stays on it.', 'No limite o botão ganha `aria-disabled="true"`, não `disabled`, para o foco do teclado continuar nele.'),
      l('Each button needs an `aria-label` ("Less", "More") and the input its own label.', 'Cada botão precisa de `aria-label` ("Menos", "Mais") e o input do seu rótulo.'),
    ],
    do: [l('Set `min`, `max` and `step` on the input.', 'Defina `min`, `max` e `step` no input.')],
    dont: [l('Do not use it for large ranges; typing or a range input is faster.', 'Não use para faixas grandes; digitar ou um input de faixa é mais rápido.')],
  },
  {
    id: 'range-dual', doc, base: ['.range-dual'],
    name: l('Dual range', 'Faixa dupla'),
    description: l('Two native range inputs on one track for a minimum and a maximum. `ui.js` keeps them from crossing and paints the chosen stretch through `--from` and `--to`.', 'Dois inputs de faixa nativos na mesma trilha para um mínimo e um máximo. O `ui.js` impede que se cruzem e pinta o trecho escolhido por `--from` e `--to`.'),
    attributes: [attr('data-range-dual', '.range-dual', 'Turns the behavior on.', 'Liga o comportamento.')],
    script: true,
    a11y: [
      l('Both handles are native range inputs: keyboard and screen reader support come from the browser.', 'As duas alças são inputs de faixa nativos: teclado e leitor de tela vêm do navegador.'),
      l('Give each input its own `aria-label` ("Minimum price", "Maximum price").', 'Dê a cada input o seu `aria-label` ("Preço mínimo", "Preço máximo").'),
    ],
    do: [l('Show both values in text next to the track.', 'Mostre os dois valores em texto ao lado da trilha.')],
    dont: [l('Do not use it for a single value; that is `.range`.', 'Não use para um valor só; isso é `.range`.')],
  },
  {
    id: 'password', doc, base: ['.password'], parts: ['password-toggle'],
    name: l('Password with show/hide', 'Senha com mostrar/ocultar'),
    description: l('A password input with a button that shows or hides the value. Without JavaScript the button is hidden.', 'Um input de senha com um botão que mostra ou oculta o valor. Sem JavaScript o botão some.'),
    attributes: [
      attr('data-password-toggle', '.password-toggle', 'Turns the button on.', 'Liga o botão.'),
      attr('aria-pressed="true"', '.password-toggle', 'Set by `ui.js` while the password is visible; it also switches the icon.', 'Colocado pelo `ui.js` enquanto a senha está visível; também troca o ícone.'),
    ],
    script: true,
    a11y: [
      l('The toggle is a button with `aria-pressed`; `ui.js` adds `type="button"` and an `aria-label` when the HTML has none.', 'O botão de alternar tem `aria-pressed`; o `ui.js` coloca `type="button"` e `aria-label` quando o HTML não traz.'),
    ],
    do: [l('Keep `autocomplete="current-password"` or `new-password` on the input.', 'Mantenha `autocomplete="current-password"` ou `new-password` no input.')],
    dont: [l('Do not block pasting into the field.', 'Não bloqueie colar no campo.')],
  },
  {
    id: 'rating', doc, base: ['.rating'], sizes: ['rating-sm', 'rating-lg'],
    name: l('Star rating', 'Estrelas'),
    description: l('Stars people vote with, built from native radio inputs and their labels. No JavaScript.', 'Estrelas para votar, feitas de inputs de rádio nativos e seus rótulos. Sem JavaScript.'),
    a11y: [
      l('It is a radio group: arrow keys change the value, and each label needs text for screen readers (`<span class="sr-only">3 stars</span>`).', 'É um grupo de rádios: as setas mudam o valor, e cada rótulo precisa de texto para leitor de tela (`<span class="sr-only">3 estrelas</span>`).'),
      l('The star is drawn on the label, so the keyboard focus ring is not clipped.', 'A estrela é desenhada no rótulo, então o anel de foco do teclado não é cortado.'),
    ],
    do: [l('Wrap it in a `<fieldset>` with a `<legend>` that asks the question.', 'Envolva num `<fieldset>` com um `<legend>` que faz a pergunta.')],
    dont: [l('Do not use it to show a score; that is `.rating-display`.', 'Não use para mostrar uma nota; isso é `.rating-display`.')],
  },
  {
    id: 'rating-display', doc, base: ['.rating-display'],
    name: l('Rating display', 'Nota só leitura'),
    description: l('A read-only score in stars, with fractions, set by `--value`.', 'Uma nota somente leitura em estrelas, com fração, definida por `--value`.'),
    a11y: [l('The stars are a background: write `role="img"` and an `aria-label` with the score ("4.5 out of 5").', 'As estrelas são um fundo: escreva `role="img"` e um `aria-label` com a nota ("4,5 de 5").')],
    do: [l('Show the number next to it when the exact score matters.', 'Mostre o número ao lado quando a nota exata importa.')],
    dont: [l('Do not make it clickable.', 'Não faça dele algo clicável.')],
  },
  {
    id: 'progress-ring', doc, base: ['.progress-ring'], sizes: ['progress-ring-lg'],
    name: l('Progress ring', 'Anel de progresso'),
    description: l('A circular progress indicator set by `--value`, with room for a label in the middle. It takes the colors of the bar: `progress-success`, `progress-warning`, `progress-danger`.', 'Um indicador circular de progresso definido por `--value`, com espaço para um rótulo no meio. Aceita as cores da barra: `progress-success`, `progress-warning`, `progress-danger`.'),
    a11y: [l('Write `role="progressbar"` with `aria-valuenow` (and an `aria-label`); the ring itself is only drawn.', 'Escreva `role="progressbar"` com `aria-valuenow` (e um `aria-label`); o anel em si é só desenho.')],
    do: [l('Keep `--value` and `aria-valuenow` in sync.', 'Mantenha `--value` e `aria-valuenow` iguais.')],
    dont: [l('Do not use it for an unknown duration; that is a `.spinner`.', 'Não use para duração desconhecida; isso é um `.spinner`.')],
  },
  {
    id: 'chip', doc, base: ['.chip'], parts: ['chip-remove'],
    name: l('Chip', 'Chip'),
    description: l('A filter that toggles (`<button class="chip" aria-pressed="false">`) or a removable value (`<span class="chip" data-dismissible>` with a `.chip-remove` button). A chip with `aria-disabled="true"` or a disabled toggle button is dimmed, gets no hover, and `ui.js` ignores its remove button; the application keeps the toggle state unchanged while disabled.', 'Um filtro que liga e desliga (`<button class="chip" aria-pressed="false">`) ou um valor removível (`<span class="chip" data-dismissible>` com um botão `.chip-remove`). Um chip com `aria-disabled="true"` ou um botão de filtro desabilitado fica apagado, sem hover, e o `ui.js` ignora o botão de remover; a aplicação mantém o estado do filtro inalterado enquanto desabilitado.'),
    attributes: [
      attr('aria-pressed="true"', 'button.chip', 'The filter is on.', 'O filtro está ligado.'),
      attr('aria-disabled="true"', '.chip', 'A chip that is disabled: dimmed, with no hover and a not-allowed cursor; its remove button is also dimmed and ignored by `ui.js`.', 'Um chip desabilitado: apagado, sem hover e com cursor de bloqueado; o botão de remover também fica apagado e é ignorado pelo `ui.js`.'),
      attr('disabled', 'button.chip', 'Native disabled filter button: same look as `aria-disabled` and no toggle while disabled.', 'Botão de filtro desabilitado nativamente: mesma aparência de `aria-disabled` e sem alternar enquanto desabilitado.'),
      attr('data-dismissible', '.chip', 'Marks the chip as the element a `data-dismiss` button inside it removes (needs `ui.js`).', 'Marca o chip como o elemento que um botão `data-dismiss` dentro dele remove (precisa do `ui.js`).'),
    ],
    script: true,
    a11y: [
      l('A filter chip is a `<button>` with `aria-pressed`; update the attribute when it toggles, and leave it unchanged while the chip is disabled.', 'Um chip de filtro é um `<button>` com `aria-pressed`; atualize o atributo quando alternar e deixe-o inalterado enquanto o chip estiver desabilitado.'),
      l('The remove button needs an `aria-label` that names the value ("Remove Design").', 'O botão de remover precisa de um `aria-label` que nomeie o valor ("Remover Design").'),
      l('A disabled chip keeps its label readable and gets no hover; its remove button is dimmed, keeps the not-allowed cursor, and does nothing when clicked. Backspace in an empty tag input also skips a disabled last chip. On touch screens the chip and the remove button have a target of at least 44px.', 'Um chip desabilitado mantém o rótulo legível e não responde ao hover; o botão de remover fica apagado, mantém o cursor de bloqueado e não faz nada ao clicar. Backspace num campo de tags vazio também pula o último chip desabilitado. Em telas de toque o chip e o botão de remover têm alvo de pelo menos 44px.'),
    ],
    do: [l('Keep the text short.', 'Mantenha o texto curto.')],
    dont: [l('Do not use a chip for a status; that is a `.badge`.', 'Não use chip para status; isso é um `.badge`.')],
  },
  {
    id: 'tag-input', doc, base: ['.tag-input'],
    name: l('Tag input', 'Campo de tags'),
    description: l('A text field that turns what is typed into chips, each with a hidden input of the same name for the form.', 'Um campo de texto que transforma o que é digitado em chips, cada um com um input hidden de mesmo nome para o formulário.'),
    attributes: [
      attr('data-tag-input', '.tag-input', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-name="tags"', '.tag-input', 'The `name` of the hidden inputs (default `tags`).', 'O `name` dos inputs hidden (padrão `tags`).'),
      attr('data-max="<n>"', '.tag-input', 'The maximum number of tags; what does not fit stays in the field.', 'O número máximo de tags; o que não cabe fica no campo.'),
      attr('data-remove-label="Remove"', '.tag-input', 'The start of the `aria-label` of each remove button.', 'O começo do `aria-label` de cada botão de remover.'),
    ],
    script: true,
    a11y: [
      l('Enter or a comma adds a tag; Backspace in the empty field removes the last one.', 'Enter ou vírgula adiciona uma tag; Backspace no campo vazio tira a última.'),
      l('Each remove button is named after its tag, and focus returns to the field after a removal.', 'Cada botão de remover leva o nome da sua tag, e o foco volta ao campo depois de remover.'),
      l('The text input needs an `aria-label` or a `<label>`.', 'O input de texto precisa de `aria-label` ou de um `<label>`.'),
    ],
    do: [l('Say in a hint how to add a tag ("Press Enter to add").', 'Diga numa dica como adicionar uma tag ("Enter para adicionar").')],
    dont: [l('Do not rely on it without JavaScript for required data: without `ui.js` it is a plain text field.', 'Não dependa dele sem JavaScript para dado obrigatório: sem o `ui.js` é um campo de texto simples.')],
  },
  {
    id: 'dropzone', doc, base: ['.dropzone'], parts: ['dropzone-title', 'dropzone-action'], sizes: ['dropzone-compact'], states: ['is-dragging'],
    name: l('Dropzone', 'Área de envio'),
    description: l('A `<label>` around a file input: clicking opens the file picker without JavaScript. With `ui.js`, files can be dropped on it; the ones outside `accept` are reported in the `tk:files-rejected` event.', 'Um `<label>` em volta de um input de arquivo: clicar abre o seletor sem JavaScript. Com o `ui.js` dá para soltar arquivos nela; os que ficam fora do `accept` saem no evento `tk:files-rejected`.'),
    attributes: [
      attr('data-dropzone', '.dropzone', 'Turns drag and drop on.', 'Liga o arrastar e soltar.'),
      attr('data-file-list="<id>"', '.dropzone', 'The `id` of the `.file-list` that shows the chosen files.', 'O `id` da `.file-list` que mostra os arquivos escolhidos.'),
    ],
    script: true,
    a11y: [
      l('The file input stays in the page (visually hidden with `sr-only`), so it is reachable by keyboard; its focus draws the ring on the whole area.', 'O input de arquivo continua na página (escondido com `sr-only`), então é alcançável pelo teclado; o foco dele desenha o anel na área inteira.'),
      l('Drag and drop is an extra: the same files can always be chosen through the picker.', 'Arrastar e soltar é um extra: os mesmos arquivos sempre podem ser escolhidos pelo seletor.'),
    ],
    do: [l('Write the accepted formats and the size limit in the area.', 'Escreva na área os formatos aceitos e o limite de tamanho.')],
    dont: [l('Do not make drag and drop the only way to send a file.', 'Não faça do arrastar e soltar a única forma de enviar um arquivo.')],
  },
  {
    id: 'file-list', doc, base: ['.file-list'], parts: ['file-item', 'file-item-main', 'file-item-name', 'file-item-meta'],
    name: l('File list', 'Lista de arquivos'),
    description: l('The list of chosen files: name, size, an optional `.progress` bar and a remove button per item.', 'A lista de arquivos escolhidos: nome, tamanho, uma barra `.progress` opcional e um botão de remover por item.'),
    attributes: [
      attr('data-state="error"', '.file-item', 'The upload failed: danger border and detail text. `data-state="done"` marks a finished one.', 'O envio falhou: borda e texto de detalhe em perigo. `data-state="done"` marca um concluído.'),
      attr('data-remove-label="Remove"', '.file-list', 'The start of the `aria-label` of each remove button `ui.js` creates.', 'O começo do `aria-label` de cada botão de remover que o `ui.js` cria.'),
    ],
    script: true,
    a11y: [
      l('Each remove button `ui.js` creates is named after its file.', 'Cada botão de remover que o `ui.js` cria leva o nome do seu arquivo.'),
      l('State is shown by color: write the error in the detail text too.', 'O estado é mostrado por cor: escreva o erro também no texto de detalhe.'),
    ],
    do: [l('Use a `<ul>` so the number of files is announced.', 'Use um `<ul>` para o número de arquivos ser anunciado.')],
    dont: [l('Do not hide the file name when it is long; it is truncated with an ellipsis.', 'Não esconda o nome do arquivo quando é longo; ele é cortado com reticências.')],
  },
];
