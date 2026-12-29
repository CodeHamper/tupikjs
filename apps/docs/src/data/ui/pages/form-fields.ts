import { l, type Localized } from '../../i18n';
import { uiCdn } from '../shared';
import type { UiDocPage, UiSection } from '../types';

/**
 * Campos especiais do @tupik/ui: cada um é um controle nativo que funciona sem JS;
 * o ui.js acrescenta o resto. Um item por campo, renderizado em seção com .map.
 */
interface SpecialField {
  id: string;
  title: Localized;
  text: Localized;
  html: Localized;
}

const fields: readonly SpecialField[] = [
  {
    id: 'otp',
    title: l('One-time code', 'Código de uso único'),
    text: l(
      'Use `.otp` with `data-otp` for a code sent by SMS or e-mail. It is one real input, so paste and the phone\'s SMS autofill work; the script draws the slots. `inputmode="numeric"` and `autocomplete="one-time-code"` are required. When the last digit is typed or pasted, the field fires `tk:otp-complete`.',
      'Use `.otp` com `data-otp` para um código enviado por SMS ou e-mail. É um único input real, então colar e o preenchimento por SMS do celular funcionam; o script desenha os espaços do código. `inputmode="numeric"` e `autocomplete="one-time-code"` são obrigatórios. Quando o último dígito é digitado ou colado, o campo dispara `tk:otp-complete`.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-otp">Verification code</label>
    <div class="otp" data-otp><input id="fx-otp" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
    <p class="hint">Enter the 6 digits we sent to your phone.</p>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-otp">Código de verificação</label>
    <div class="otp" data-otp><input id="fx-otp" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
    <p class="hint">Digite os 6 números que enviamos para o seu celular.</p>
  </div>
</div>`,
    ),
  },
  {
    id: 'stepper',
    title: l('Number stepper', 'Número com botões'),
    text: l(
      'Use `.stepper` with `data-stepper` for a quantity: a field with minus and plus buttons on each side. The buttons respect `min`, `max` and `step`; at a limit the button gets `aria-disabled`. Use `step="any"` for decimals: the buttons then move by 1. Keep `type="number"` on the input.',
      'Use `.stepper` com `data-stepper` para uma quantidade: um campo com botões de menos e mais de cada lado. Os botões respeitam `min`, `max` e `step`; no limite o botão recebe `aria-disabled`. Use `step="any"` para decimais: nesse caso, os botões avançam de 1 em 1. Mantenha `type="number"` no input.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-qty">Quantity</label>
    <div class="stepper" data-stepper>
      <button type="button" class="stepper-button" data-step="-1" aria-label="Decrease">-</button>
      <input id="fx-qty" class="input" type="number" min="1" max="10" value="1">
      <button type="button" class="stepper-button" data-step="1" aria-label="Increase">+</button>
    </div>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-qty">Quantidade</label>
    <div class="stepper" data-stepper>
      <button type="button" class="stepper-button" data-step="-1" aria-label="Diminuir">-</button>
      <input id="fx-qty" class="input" type="number" min="1" max="10" value="1">
      <button type="button" class="stepper-button" data-step="1" aria-label="Aumentar">+</button>
    </div>
  </div>
</div>`,
    ),
  },
  {
    id: 'range-dual',
    title: l('Dual range', 'Faixa dupla'),
    text: l(
      'Use `.range-dual` with `data-range-dual` for a range with two handles, such as a minimum and a maximum price. Each input has its own label. The handles never cross, and each `<output for>` shows its value. `--from` and `--to` set the start and end of the filled track on first render; the script keeps them up to date.',
      'Use `.range-dual` com `data-range-dual` para uma faixa com duas alças, como preço mínimo e máximo. Cada input tem o próprio rótulo. As alças nunca se cruzam, e cada `<output for>` mostra o seu valor. `--from` e `--to` definem o início e o fim da faixa preenchida na primeira exibição; o script os mantém atualizados.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <span class="label">Price</span>
    <div class="range-dual" data-range-dual style="--from: 20%; --to: 70%">
      <input id="fx-price-min" type="range" class="range" min="0" max="100" value="20" aria-label="Minimum price">
      <input id="fx-price-max" type="range" class="range" min="0" max="100" value="70" aria-label="Maximum price">
    </div>
    <p class="hint"><output for="fx-price-min">20</output> to <output for="fx-price-max">70</output></p>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <span class="label">Preço</span>
    <div class="range-dual" data-range-dual style="--from: 20%; --to: 70%">
      <input id="fx-price-min" type="range" class="range" min="0" max="100" value="20" aria-label="Preço mínimo">
      <input id="fx-price-max" type="range" class="range" min="0" max="100" value="70" aria-label="Preço máximo">
    </div>
    <p class="hint"><output for="fx-price-min">20</output> a <output for="fx-price-max">70</output></p>
  </div>
</div>`,
    ),
  },
  {
    id: 'password',
    title: l('Password with show and hide', 'Senha com mostrar e ocultar'),
    text: l(
      'Use `.password` around a password input. The button toggles the type between password and text and keeps `aria-pressed` up to date. Its label does not change, because `aria-pressed` already says whether the password is visible. Write an `aria-label` that names the action ("Show password"). The button is `type="button"`, so it never submits the form.',
      'Use `.password` em volta de um input de senha. O botão alterna o tipo entre senha e texto e mantém o `aria-pressed` atualizado; o rótulo dele não muda, porque o `aria-pressed` já informa se a senha está visível. Escreva um `aria-label` com o nome da ação ("Mostrar senha"). O botão é `type="button"`, então nunca envia o formulário.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-pass">Password</label>
    <div class="password">
      <input id="fx-pass" class="input" type="password" autocomplete="current-password">
      <button type="button" class="password-toggle" data-password-toggle aria-pressed="false" aria-label="Show password"></button>
    </div>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-pass">Senha</label>
    <div class="password">
      <input id="fx-pass" class="input" type="password" autocomplete="current-password">
      <button type="button" class="password-toggle" data-password-toggle aria-pressed="false" aria-label="Mostrar senha"></button>
    </div>
  </div>
</div>`,
    ),
  },
  {
    id: 'rating',
    title: l('Star rating', 'Avaliação em estrelas'),
    text: l(
      'Use `.rating` for a choice: radio buttons inside a `fieldset` with a `legend`, one label per star. It works without JavaScript and with the keyboard arrows. Use `.rating-display` with `--value` for a score that only shows: fractions are drawn, such as 4.5 of 5. Give it a `role="img"` and an `aria-label` with the score in words.',
      'Use `.rating` para uma escolha: botões de rádio dentro de um `fieldset` com `legend`, um rótulo por estrela. Funciona sem JavaScript e com as setas do teclado. Use `.rating-display` com `--value` para uma nota que só mostra: as frações são desenhadas, como 4,5 de 5. Dê a ele um `role="img"` e um `aria-label` com a nota por extenso.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <fieldset class="field">
    <legend class="label">Your rating</legend>
    <div class="rating">
      <input type="radio" id="fx-star-1" name="fx-rating" value="1"><label for="fx-star-1"><span class="sr-only">1 star</span></label>
      <input type="radio" id="fx-star-2" name="fx-rating" value="2"><label for="fx-star-2"><span class="sr-only">2 stars</span></label>
      <input type="radio" id="fx-star-3" name="fx-rating" value="3"><label for="fx-star-3"><span class="sr-only">3 stars</span></label>
      <input type="radio" id="fx-star-4" name="fx-rating" value="4"><label for="fx-star-4"><span class="sr-only">4 stars</span></label>
      <input type="radio" id="fx-star-5" name="fx-rating" value="5"><label for="fx-star-5"><span class="sr-only">5 stars</span></label>
    </div>
  </fieldset>
  <div class="cluster">
    <span class="rating-display" role="img" aria-label="4.5 out of 5 stars" style="--value: 4.5"></span>
    <span class="text-sm text-muted">4.5 from 128 reviews</span>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <fieldset class="field">
    <legend class="label">Sua nota</legend>
    <div class="rating">
      <input type="radio" id="fx-star-1" name="fx-rating" value="1"><label for="fx-star-1"><span class="sr-only">1 estrela</span></label>
      <input type="radio" id="fx-star-2" name="fx-rating" value="2"><label for="fx-star-2"><span class="sr-only">2 estrelas</span></label>
      <input type="radio" id="fx-star-3" name="fx-rating" value="3"><label for="fx-star-3"><span class="sr-only">3 estrelas</span></label>
      <input type="radio" id="fx-star-4" name="fx-rating" value="4"><label for="fx-star-4"><span class="sr-only">4 estrelas</span></label>
      <input type="radio" id="fx-star-5" name="fx-rating" value="5"><label for="fx-star-5"><span class="sr-only">5 estrelas</span></label>
    </div>
  </fieldset>
  <div class="cluster">
    <span class="rating-display" role="img" aria-label="Nota 4,5 de 5 estrelas" style="--value: 4.5"></span>
    <span class="text-sm text-muted">4,5 em 128 avaliações</span>
  </div>
</div>`,
    ),
  },
  {
    id: 'progress-ring',
    title: l('Progress ring', 'Anel de progresso'),
    text: l(
      'Use `.progress-ring` with `--value` for a circular progress. The text inside is the number. It is a `role="progressbar"` with a name and `aria-valuenow`, so the value reaches screen readers. The colors of the bar work here too: `progress-success`, `progress-warning` and `progress-danger`. It is pure CSS.',
      'Use `.progress-ring` com `--value` para um progresso circular. O texto dentro é o número. Ele é um `role="progressbar"` com um nome e `aria-valuenow`, então o valor chega aos leitores de tela. As cores da barra também valem aqui: `progress-success`, `progress-warning` e `progress-danger`. É só CSS.',
    ),
    html: l(
      `
<div class="cluster">
  <div class="progress-ring" role="progressbar" aria-label="Invoices paid" aria-valuenow="62" aria-valuemin="0" aria-valuemax="100" style="--value: 62%">62%</div>
  <div class="progress-ring progress-success" role="progressbar" aria-label="Reconciled" aria-valuenow="90" aria-valuemin="0" aria-valuemax="100" style="--value: 90%">90%</div>
</div>`,
      `
<div class="cluster">
  <div class="progress-ring" role="progressbar" aria-label="Cobranças pagas" aria-valuenow="62" aria-valuemin="0" aria-valuemax="100" style="--value: 62%">62%</div>
  <div class="progress-ring progress-success" role="progressbar" aria-label="Conciliado" aria-valuenow="90" aria-valuemin="0" aria-valuemax="100" style="--value: 90%">90%</div>
</div>`,
    ),
  },
  {
    id: 'chips',
    title: l('Chips and filters', 'Chips e filtros'),
    text: l(
      'Use `.chip` for a small label. A `button.chip` with `aria-pressed` works as a filter that stays on or off; a `.chip` with a `.chip-remove` button inside is a removable tag. Give the remove button an `aria-label` that names the chip, for example "Remove Design".',
      'Use `.chip` para um rótulo pequeno. Um `button.chip` com `aria-pressed` funciona como filtro que fica ligado ou desligado; um `.chip` com um botão `.chip-remove` dentro é uma tag que pode ser removida. Dê ao botão de remover um `aria-label` com o nome do chip, por exemplo "Remover Design".',
    ),
    html: l(
      `
<div class="cluster">
  <button type="button" class="chip" aria-pressed="true">Design</button>
  <button type="button" class="chip" aria-pressed="false">Code</button>
  <button type="button" class="chip" aria-pressed="false">Marketing</button>
</div>
<div class="cluster mt-4">
  <span class="chip">Remote <button type="button" class="chip-remove" aria-label="Remove Remote"></button></span>
  <span class="chip">Full time <button type="button" class="chip-remove" aria-label="Remove Full time"></button></span>
</div>`,
      `
<div class="cluster">
  <button type="button" class="chip" aria-pressed="true">Design</button>
  <button type="button" class="chip" aria-pressed="false">Código</button>
  <button type="button" class="chip" aria-pressed="false">Marketing</button>
</div>
<div class="cluster mt-4">
  <span class="chip">Remoto <button type="button" class="chip-remove" aria-label="Remover Remoto"></button></span>
  <span class="chip">Tempo integral <button type="button" class="chip-remove" aria-label="Remover Tempo integral"></button></span>
</div>`,
    ),
  },
  {
    id: 'tags',
    title: l('Tag input', 'Campo de tags'),
    text: l(
      'Use `.tag-input` with `data-tag-input` and `data-name` for a field where people add their own tags. Enter or a comma turns the text into a chip, with a hidden input of the same name, so the form sends every tag. Backspace in an empty field removes the last one. `data-max` sets the limit; `data-max="0"` accepts none.',
      'Use `.tag-input` com `data-tag-input` e `data-name` para um campo em que a pessoa cria as próprias tags. Enter ou vírgula transforma o texto num chip, com um input oculto de mesmo nome, então o formulário envia cada tag. Backspace num campo vazio remove a última. `data-max` define o limite; `data-max="0"` não aceita nenhuma.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-tags">Topics</label>
    <div class="tag-input" data-tag-input data-name="topics" data-max="5"><input id="fx-tags" aria-label="Topics, separated by comma"></div>
    <p class="hint">Press Enter or type a comma after each one. Up to 5.</p>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-tags">Assuntos</label>
    <div class="tag-input" data-tag-input data-name="topics" data-max="5"><input id="fx-tags" aria-label="Assuntos, separados por vírgula"></div>
    <p class="hint">Aperte Enter ou digite uma vírgula depois de cada um. Até 5.</p>
  </div>
</div>`,
    ),
  },
  {
    id: 'upload',
    title: l('File upload', 'Envio de arquivos'),
    text: l(
      'Use `.dropzone` with `data-dropzone` for a drop area. The area is a `label` with the file input inside, so a click opens the picker even without JavaScript. `data-file-list` names the `.file-list` that shows the chosen files, with a remove button for each. Dropping files replaces the selection, like picking again. Files outside `accept` are not added and fire `tk:files-rejected`.',
      'Use `.dropzone` com `data-dropzone` para uma área de soltar arquivos. A área é um `label` com o input de arquivo dentro, então um clique abre o seletor mesmo sem JavaScript. `data-file-list` aponta para a `.file-list` que mostra os arquivos escolhidos, com um botão de remover para cada um. Soltar arquivos troca a seleção, como escolher de novo. Arquivos fora de `accept` não entram e disparam `tk:files-rejected`.',
    ),
    html: l(
      `
<div class="stack max-w-md">
  <label class="dropzone" data-dropzone data-file-list="fx-files">
    <input type="file" class="sr-only" accept=".pdf,image/*" multiple>
    <span class="dropzone-title">Drop files here</span>
    <span class="dropzone-action">or choose from your computer</span>
  </label>
  <ul id="fx-files" class="file-list"></ul>
</div>`,
      `
<div class="stack max-w-md">
  <label class="dropzone" data-dropzone data-file-list="fx-files">
    <input type="file" class="sr-only" accept=".pdf,image/*" multiple>
    <span class="dropzone-title">Solte os arquivos aqui</span>
    <span class="dropzone-action">ou escolha no computador</span>
  </label>
  <ul id="fx-files" class="file-list"></ul>
</div>`,
    ),
  },
  {
    id: 'mask',
    title: l('Masked fields', 'Campos com máscara'),
    text: l(
      `
      Use \`data-mask\` on a text-like \`<input>\` (\`type="text"\`, \`tel\` or \`search\`; never \`number\`) and load the script of its own, \`@tupik/ui/js/mask\` (1.6 kB gzip), only on pages with masked fields. It works with or without \`ui.js\`, declares no global and adds the \`tk-js\` class to \`<html>\`. Without JavaScript the field is an ordinary input: the mask is progressive enhancement, and the form sends the formatted text. The script never changes \`type\`, \`inputmode\`, \`autocomplete\` or \`aria-invalid\`; set those in the markup when they help.

      \`\`\`js
      import '@tupik/ui/js/mask'; // the masks
      \`\`\`

      \`\`\`html
      <script src="${uiCdn('mask.min.js')}" defer></script>
      \`\`\`

      | \`data-mask\` | Format |
      | --- | --- |
      | \`cpf\` | up to 11 digits: \`000.000.000-00\` |
      | \`cnpj\` | up to 14 digits: \`00.000.000/0000-00\` |
      | \`cep\` | up to 8 digits: \`00000-000\` |
      | \`phone\` | Brazilian phone, digits only, up to 11 digits: 10 digits \`(00) 0000-0000\`, 11 digits \`(00) 00000-0000\`. While typing: \`(DD\` up to 2 digits, \`(DD) NNNN\` from 3 to 6, \`(DD) NNNN-NNNN\` from 7 to 10, and the 11th digit switches to \`(DD) NNNNN-NNNN\` |
      | \`money\` | digits from the right in Brazilian format: \`5\` becomes \`0,05\`, \`1234\` becomes \`12,34\`, \`123456\` becomes \`1.234,56\`; empty stays empty; up to 15 digits. It inserts no \`R$\`: use \`.input-group\` with \`.input-addon\` |
      | any other pattern | \`0\` is a digit, \`A\` is a letter and other characters are literal separators: \`00000-000\`, \`AA-0000\` |

      Unknown names and patterns that are neither a preset nor a valid \`0\`/\`A\` pattern are ignored safely, leaving the field untouched. Fixed-length presets and patterns clamp to their length, and invalid characters are not accepted into the value. Values already in the field are formatted when the script loads; later, editing keeps the caret after the same count of accepted characters, Backspace over a separator deletes the digit next to it instead of only the separator, and a pasted formatted value is normalized. IME composition is not formatted mid-composition, a form \`reset\` formats the reset values again on the next microtask, and disabled or readonly fields are skipped. Fields inserted later are handled by event delegation on their first input; dispatch \`document.dispatchEvent(new Event('tk:init'))\` to format their existing values immediately.

      A mask does not validate: length and check digits (CPF, CNPJ) remain application or business validation. The submitted value is the formatted text, there is no date or time preset in this scope, and \`type="number"\` is not supported.
      `,
      `
      Use \`data-mask\` num \`<input>\` de texto (\`type="text"\`, \`tel\` ou \`search\`; nunca \`number\`) e carregue o script próprio, \`@tupik/ui/js/mask\` (1,6 kB gzip), só em páginas com campos mascarados. Ele funciona com ou sem o \`ui.js\`, não declara nome global e adiciona a classe \`tk-js\` ao \`<html>\`. Sem JavaScript o campo é um input comum: a máscara é melhoria progressiva, e o formulário envia o texto formatado. O script nunca muda \`type\`, \`inputmode\`, \`autocomplete\` nem \`aria-invalid\`; escreva esses atributos na marcação quando ajudarem.

      \`\`\`js
      import '@tupik/ui/js/mask'; // as máscaras
      \`\`\`

      \`\`\`html
      <script src="${uiCdn('mask.min.js')}" defer></script>
      \`\`\`

      | \`data-mask\` | Formato |
      | --- | --- |
      | \`cpf\` | até 11 dígitos: \`000.000.000-00\` |
      | \`cnpj\` | até 14 dígitos: \`00.000.000/0000-00\` |
      | \`cep\` | até 8 dígitos: \`00000-000\` |
      | \`phone\` | telefone brasileiro, só dígitos, até 11 dígitos: 10 dígitos \`(00) 0000-0000\`, 11 dígitos \`(00) 00000-0000\`. Ao digitar: \`(DD\` até 2 dígitos, \`(DD) NNNN\` de 3 a 6, \`(DD) NNNN-NNNN\` de 7 a 10, e o 11º dígito troca para \`(DD) NNNNN-NNNN\` |
      | \`money\` | dígitos da direita no formato brasileiro: \`5\` vira \`0,05\`, \`1234\` vira \`12,34\`, \`123456\` vira \`1.234,56\`; vazio continua vazio; até 15 dígitos. Não insere \`R$\`: use \`.input-group\` com \`.input-addon\` |
      | qualquer outro padrão | \`0\` é dígito, \`A\` é letra e os outros caracteres são separadores literais: \`00000-000\`, \`AA-0000\` |

      Nomes desconhecidos e padrões que não são nem um preset nem um padrão válido de \`0\`/\`A\` são ignorados com segurança, deixando o campo intacto. Presets e padrões de tamanho fixo cortam no limite, e caracteres inválidos não entram no valor. Valores que já estão no campo são formatados quando o script carrega; depois, ao editar, o caret fica depois da mesma contagem de caracteres aceitos, Backspace sobre um separador apaga o dígito vizinho em vez de só o separador, e um valor colado já formatado é normalizado. A composição de IME não é formatada no meio, um \`reset\` do formulário formata de novo os valores repostos na microtarefa seguinte, e campos desabilitados ou somente leitura são pulados. Campos inseridos depois são atendidos por delegação no primeiro input; dispare \`document.dispatchEvent(new Event('tk:init'))\` para formatar os valores existentes na hora.

      Uma máscara não valida: comprimento e dígitos verificadores (CPF, CNPJ) continuam sendo validação da aplicação ou do negócio. O valor enviado é o texto formatado, não há preset de data ou hora neste escopo, e \`type="number"\` não é suportado.
      `,
    ),
    html: l(
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-mask-cpf">CPF</label>
    <input class="input" id="fx-mask-cpf" type="text" inputmode="numeric" maxlength="14" autocomplete="off" data-mask="cpf" value="12345678909">
  </div>
  <div class="field">
    <label class="label" for="fx-mask-phone">Phone</label>
    <input class="input" id="fx-mask-phone" type="tel" inputmode="numeric" maxlength="15" autocomplete="tel" data-mask="phone" value="11987654321">
  </div>
  <div class="field">
    <label class="label" for="fx-mask-total">Invoice total</label>
    <div class="input-group">
      <span class="input-addon">R$</span>
      <input class="input" id="fx-mask-total" type="text" inputmode="numeric" maxlength="20" data-mask="money" value="123456">
    </div>
    <p class="hint">Submits 1.234,56: the form sends the formatted text, without the symbol.</p>
  </div>
</div>`,
      `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="fx-mask-cpf">CPF</label>
    <input class="input" id="fx-mask-cpf" type="text" inputmode="numeric" maxlength="14" autocomplete="off" data-mask="cpf" value="12345678909">
  </div>
  <div class="field">
    <label class="label" for="fx-mask-phone">Telefone</label>
    <input class="input" id="fx-mask-phone" type="tel" inputmode="numeric" maxlength="15" autocomplete="tel" data-mask="phone" value="11987654321">
  </div>
  <div class="field">
    <label class="label" for="fx-mask-total">Total da cobrança</label>
    <div class="input-group">
      <span class="input-addon">R$</span>
      <input class="input" id="fx-mask-total" type="text" inputmode="numeric" maxlength="20" data-mask="money" value="123456">
    </div>
    <p class="hint">Envia 1.234,56: o formulário manda o texto formatado, sem o símbolo.</p>
  </div>
</div>`,
    ),
  },
];

const fieldSections: readonly UiSection[] = fields.map((field) => ({
  id: field.id,
  title: field.title,
  blocks: [
    { kind: 'md', text: field.text },
    { kind: 'example', layout: 'block', html: field.html },
  ],
}));

const page: UiDocPage = {
  slug: 'form-fields',
  group: 'components',
  order: 9,
  title: l('Special form fields', 'Campos especiais de formulário'),
  description: l(
    'One-time code, number stepper, dual range, password toggle, star rating, progress ring, chips, tag input, file upload and masked fields.',
    'Código de uso único, número com botões, faixa dupla, mostrar senha, estrelas, anel de progresso, chips, campo de tags, envio de arquivos e campos com máscara.',
  ),
  sections: [
    {
      id: 'basics',
      title: l('Before you start', 'Antes de começar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The fields on this page are part of \`@tupik/ui\`, the same stylesheet as the rest of the components. Each one is a native control first, so it works with JavaScript off: a button, a radio group, a file input. \`ui.js\` adds the extras (the drawn code slots, the toggle, the list of files).

            Every field here has a visible label, buttons with \`type="button"\`, and the same markup in English and Portuguese. Fields added to the page later (a single page app, htmx, islands) are set up on first focus, touch or drag. To set them all up at once, dispatch \`tk:init\` on the document; running it twice is safe.
            `,
            `
            Os campos desta página fazem parte do \`@tupik/ui\`, a mesma folha de estilo dos demais componentes. Cada um é um controle nativo antes de tudo, então funciona com JavaScript desligado: um botão, um grupo de rádios, um input de arquivo. O \`ui.js\` acrescenta o resto (os espaços do código, o botão de mostrar, a lista de arquivos).

            Todo campo aqui tem rótulo visível, botões com \`type="button"\` e o mesmo markup em inglês e português. Campos adicionados à página depois (um app de página única, htmx, ilhas) são preparados no primeiro foco, toque ou arrasto. Para preparar todos de uma vez, dispare \`tk:init\` no documento; rodar duas vezes é seguro.
            `,
          ),
        },
      ],
    },
    ...fieldSections,
    {
      id: 'events',
      title: l('Events', 'Eventos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            All the events bubble, so one listener on \`document\` catches them all.

            | Event | Detail | Fired when |
            | --- | --- | --- |
            | \`tk:otp-complete\` | \`{ value }\` | The code has every digit. |
            | \`tk:tags\` | \`{ values }\` | A tag is added or removed. |
            | \`tk:files-rejected\` | \`{ names }\` | Files outside \`accept\` are dropped or picked. |
            | \`tk:init\` | none | Dispatch it to set up every field on the page now. |
            `,
            `
            Todos os eventos sobem pelo DOM, então um único listener em \`document\` captura todos.

            | Evento | Detalhe | Disparado quando |
            | --- | --- | --- |
            | \`tk:otp-complete\` | \`{ value }\` | O código tem todos os dígitos. |
            | \`tk:tags\` | \`{ values }\` | Uma tag é adicionada ou removida. |
            | \`tk:files-rejected\` | \`{ names }\` | Arquivos fora de \`accept\` são soltos ou escolhidos. |
            | \`tk:init\` | nenhum | Dispare para preparar todos os campos da página agora. |
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          title: l('Listening to the events', 'Ouvindo os eventos'),
          code: `document.addEventListener('tk:otp-complete', (event) => {
  verifyCode(event.detail.value);
});

document.addEventListener('tk:files-rejected', (event) => {
  showError(\`Not allowed: \${event.detail.names.join(', ')}\`);
});`,
        },
      ],
    },
    {
      id: 'accessibility',
      title: l('Accessibility', 'Acessibilidade'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Give every control a visible label. The one-time code, the stepper and the tag input keep their \`label\` with \`for\` and \`id\`; the range and the file input get an \`aria-label\` when the visible text is not enough.
            - The stars are radio buttons with a \`legend\`, so the keyboard arrows choose one. The score for display is read from \`aria-label\`, in words, not from the stars.
            - The progress ring is a \`progressbar\` with \`aria-valuenow\`. Put the number in the text too, as the example does.
            - The drop area is a label around a real file input: it takes focus with Tab, and it shows a focus ring when focused.
            - The password button says what it does: "Show password" when hidden, "Hide password" when shown. The script keeps \`aria-pressed\` up to date.
            - Errors have text: "Use up to 5 topics", not only a red border. Link the message with \`aria-describedby\`, or let [\`TupikUI.setErrors\`](/ui/docs/forms/#script-errors) do it.
            `,
            `
            - Dê a cada controle um rótulo visível. O código de uso único, o número com botões e o campo de tags mantêm o \`label\` com \`for\` e \`id\`; a faixa e o input de arquivo recebem \`aria-label\` quando o texto visível não basta.
            - As estrelas são botões de rádio com \`legend\`, então as setas do teclado escolhem uma. A nota de exibição é lida do \`aria-label\`, por extenso, e não das estrelas.
            - O anel de progresso é um \`progressbar\` com \`aria-valuenow\`. Coloque o número no texto também, como no exemplo.
            - A área de soltar é um label em volta de um input de arquivo real: ela recebe foco com Tab e mostra o anel de foco quando recebe foco.
            - O botão de senha diz o que faz: "Mostrar senha" quando oculta, "Ocultar senha" quando visível. O script mantém o \`aria-pressed\` atualizado.
            - Erros têm texto: "Use até 5 assuntos", não só uma borda vermelha. Ligue a mensagem com \`aria-describedby\`, ou deixe com o [\`TupikUI.setErrors\`](/ui/docs/forms/#script-errors).
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
