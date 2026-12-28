import { l } from '../../i18n';
import { comboboxFilter, dateField, dateFieldLimits, dateFieldStates } from '../app-components';
import { icon, icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Campos especiais: código, senha, número com botões, faixa dupla, tags, chips, estrelas, envio de arquivos e busca. */

const closeIcon = icon('<path d="M6 6l12 12M18 6 6 18"/>');

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'otp',
    name: l('One-time code', 'Código de uso único'),
    text: l('Six boxes for a code sent by SMS or e-mail, drawn over one real input so paste and autofill work.', 'Seis caixas para um código enviado por SMS ou e-mail, desenhadas sobre um único input real, para que colar e o preenchimento automático funcionem.'),
    covers: ['otp'],
    section: 'otp',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-otp-code">${t(lang, 'Verification code', 'Código de verificação')}</label>
    <div class="otp" data-otp data-otp-group="3"><input id="cat-otp-code" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
    <p class="hint">${t(lang, 'Enter the 6 digits we sent to your phone.', 'Digite os 6 números que enviamos para o seu celular.')}</p>
  </div>
</div>`,
  },
  {
    id: 'otp-states',
    name: l('One-time code with error', 'Código com erro'),
    text: l('An invalid code gets `aria-invalid="true"` and a message linked with `aria-describedby`.', 'Um código inválido recebe `aria-invalid="true"` e uma mensagem ligada por `aria-describedby`.'),
    covers: ['otp'],
    section: 'otp',
    layout: 'block',
    states: ['aria-invalid', 'disabled'],
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-otp-states-wrong">${t(lang, 'Verification code', 'Código de verificação')}</label>
    <div class="otp otp-sm" data-otp data-otp-group="3"><input id="cat-otp-states-wrong" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-invalid="true" aria-describedby="cat-otp-states-error" value="123456"></div>
    <p class="field-error" id="cat-otp-states-error">${t(lang, 'This code is wrong or has expired.', 'Este código está errado ou expirou.')}</p>
  </div>
  <div class="field">
    <label class="label" for="cat-otp-states-locked">${t(lang, 'Locked for 30 seconds', 'Bloqueado por 30 segundos')}</label>
    <div class="otp otp-sm" data-otp data-otp-group="3"><input id="cat-otp-states-locked" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code" disabled></div>
  </div>
</div>`,
  },
  {
    id: 'password',
    name: l('Password with show and hide', 'Senha com mostrar e ocultar'),
    text: l('A password input with a button that shows or hides the value and tells assistive tech which state it is in.', 'Um input de senha com um botão que mostra ou oculta o valor e informa aos leitores de tela em que estado está.'),
    covers: ['password'],
    section: 'password',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-password-input">${t(lang, 'Password', 'Senha')}</label>
    <div class="password">
      <input id="cat-password-input" class="input" type="password" autocomplete="current-password">
      <button type="button" class="password-toggle" data-password-toggle aria-pressed="false" aria-label="${t(lang, 'Show password', 'Mostrar senha')}"></button>
    </div>
  </div>
</div>`,
  },
  {
    id: 'stepper',
    name: l('Number stepper', 'Número com botões'),
    text: l('A quantity with minus and plus buttons. At the limit the button is dimmed and stays in the keyboard focus order.', 'Uma quantidade com botões de menos e mais. No limite o botão fica esmaecido e continua na ordem de foco do teclado.'),
    covers: ['stepper'],
    section: 'stepper',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-stepper-qty">${t(lang, 'Items on the invoice', 'Itens na cobrança')}</label>
    <div class="stepper" data-stepper>
      <button type="button" class="stepper-button" data-step="-1" aria-label="${t(lang, 'Less', 'Menos')}">-</button>
      <input id="cat-stepper-qty" class="input" type="number" min="1" max="10" value="2">
      <button type="button" class="stepper-button" data-step="1" aria-label="${t(lang, 'More', 'Mais')}">+</button>
    </div>
    <p class="hint">${t(lang, 'Up to 10 items per invoice.', 'Até 10 itens por cobrança.')}</p>
  </div>
</div>`,
  },
  {
    id: 'range-dual',
    name: l('Dual range', 'Faixa dupla'),
    text: l('Two handles on one track for a minimum and a maximum, with both values written next to it.', 'Duas alças numa trilha para um mínimo e um máximo, com os dois valores escritos ao lado.'),
    covers: ['range-dual'],
    section: 'range-dual',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <span class="label">${t(lang, 'Amount', 'Valor')}</span>
    <div class="range-dual" data-range-dual style="--from: 20%; --to: 70%">
      <input id="cat-range-dual-min" type="range" class="range" min="0" max="100" value="20" aria-label="${t(lang, 'Minimum amount', 'Valor mínimo')}">
      <input id="cat-range-dual-max" type="range" class="range" min="0" max="100" value="70" aria-label="${t(lang, 'Maximum amount', 'Valor máximo')}">
    </div>
    <p class="hint"><output for="cat-range-dual-min">20</output> ${t(lang, 'to', 'a')} <output for="cat-range-dual-max">70</output></p>
  </div>
</div>`,
  },
  {
    id: 'tag-input',
    name: l('Tag input', 'Campo de tags'),
    text: l('Enter turns the text into a chip. Each chip can be removed, and the form gets one value per tag.', 'Enter transforma o texto num chip. Cada chip pode ser removido, e o formulário recebe um valor por tag.'),
    covers: ['tag-input'],
    section: 'tags',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-tag-input-field">${t(lang, 'Topics', 'Assuntos')}</label>
    <div class="tag-input" data-tag-input data-name="topics" data-max="5" data-remove-label="${t(lang, 'Remove', 'Remover')}">
      <span class="chip" data-dismissible>${t(lang, 'Invoices', 'Faturas')}<button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove Invoices', 'Remover Faturas')}"></button><input type="hidden" name="topics" value="${t(lang, 'Invoices', 'Faturas')}"></span>
      <span class="chip" data-dismissible>${t(lang, 'Taxes', 'Impostos')}<button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove Taxes', 'Remover Impostos')}"></button><input type="hidden" name="topics" value="${t(lang, 'Taxes', 'Impostos')}"></span>
      <input id="cat-tag-input-field" aria-label="${t(lang, 'Topics, separated by comma', 'Assuntos, separados por vírgula')}">
    </div>
    <p class="hint">${t(lang, 'Press Enter or type a comma after each one. Up to 5.', 'Aperte Enter ou digite uma vírgula depois de cada um. Até 5.')}</p>
  </div>
</div>`,
  },
  {
    id: 'chip',
    name: l('Chips and filters', 'Chips e filtros'),
    text: l('A filter that stays on or off or can be disabled, and removable tags whose button names what it removes.', 'Um filtro que fica ligado ou desligado ou pode ser desabilitado, e tags removíveis cujo botão diz o que remove.'),
    covers: ['chip'],
    section: 'chips',
    layout: 'block',
    states: ['aria-pressed', 'disabled', 'aria-disabled="true"'],
    html: (lang) => `
<div class="stack">
  <div class="cluster">
    <button type="button" class="chip" aria-pressed="true">Design</button>
    <button type="button" class="chip" aria-pressed="false">${t(lang, 'Code', 'Código')}</button>
    <button type="button" class="chip" aria-pressed="false">Marketing</button>
    <button type="button" class="chip" aria-pressed="false" disabled>${t(lang, 'Archived', 'Arquivado')}</button>
    <button type="button" class="chip" aria-pressed="false" aria-disabled="true">${t(lang, 'Budget', 'Orçamento')}</button>
  </div>
  <div class="cluster">
    <span class="chip" data-dismissible>${t(lang, 'Remote', 'Remoto')}<button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove Remote', 'Remover Remoto')}"></button></span>
    <span class="chip" data-dismissible>${t(lang, 'Full time', 'Tempo integral')}<button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove Full time', 'Remover Tempo integral')}"></button></span>
    <span class="chip" data-dismissible aria-disabled="true">${t(lang, 'On site', 'Presencial')}<button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove On site', 'Remover Presencial')}"></button></span>
  </div>
</div>`,
  },
  {
    id: 'rating',
    name: l('Star rating and score', 'Estrelas e nota'),
    text: l('A radio group for a vote, and a read-only score that draws fractions such as 4.5 of 5.', 'Um grupo de rádios para votar, e uma nota só de leitura que desenha frações, como 4,5 de 5.'),
    covers: ['rating', 'rating-display'],
    section: 'rating',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <fieldset class="field">
    <legend class="label">${t(lang, 'Your rating', 'Sua nota')}</legend>
    <div class="rating">
      <input type="radio" id="cat-rating-1" name="cat-rating-${lang}" value="1"><label for="cat-rating-1"><span class="sr-only">${t(lang, '1 star', '1 estrela')}</span></label>
      <input type="radio" id="cat-rating-2" name="cat-rating-${lang}" value="2"><label for="cat-rating-2"><span class="sr-only">${t(lang, '2 stars', '2 estrelas')}</span></label>
      <input type="radio" id="cat-rating-3" name="cat-rating-${lang}" value="3"><label for="cat-rating-3"><span class="sr-only">${t(lang, '3 stars', '3 estrelas')}</span></label>
      <input type="radio" id="cat-rating-4" name="cat-rating-${lang}" value="4" checked><label for="cat-rating-4"><span class="sr-only">${t(lang, '4 stars', '4 estrelas')}</span></label>
      <input type="radio" id="cat-rating-5" name="cat-rating-${lang}" value="5"><label for="cat-rating-5"><span class="sr-only">${t(lang, '5 stars', '5 estrelas')}</span></label>
    </div>
  </fieldset>
  <div class="cluster">
    <span class="rating-display" role="img" aria-label="${t(lang, '4.5 out of 5 stars', 'Nota 4,5 de 5 estrelas')}" style="--value: 4.5"></span>
    <span class="text-sm text-muted">${t(lang, '4.5 from 128 reviews', '4,5 em 128 avaliações')}</span>
  </div>
</div>`,
  },
  {
    id: 'dropzone',
    name: l('Dropzone and file list', 'Área de envio e lista de arquivos'),
    text: l('A drop area that is also the label of the file input, so a click opens the picker; chosen files appear in the list.', 'Uma área para soltar arquivos que também é o label do input de arquivo, então um clique abre o seletor. Os arquivos escolhidos aparecem na lista.'),
    covers: ['dropzone', 'file-list'],
    section: 'upload',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <label class="dropzone" data-dropzone data-file-list="cat-dropzone-files">
    <input type="file" class="sr-only" accept=".pdf,image/*" multiple>
    <span class="dropzone-title">${t(lang, 'Drop files here', 'Solte os arquivos aqui')}</span>
    <span class="dropzone-action">${t(lang, 'or choose from your computer. PDF or image, up to 10 MB', 'ou escolha no computador. PDF ou imagem, até 10 MB')}</span>
  </label>
  <ul id="cat-dropzone-files" class="file-list" data-remove-label="${t(lang, 'Remove', 'Remover')}"></ul>
</div>`,
  },
  {
    id: 'file-list',
    name: l('File list states', 'Estados da lista de arquivos'),
    text: l('Each file shows its name, size and state. An error is written in the text, not only in red.', 'Cada arquivo mostra seu nome, tamanho e estado. Um erro aparece no texto, e não só em vermelho.'),
    covers: ['file-list'],
    section: 'upload',
    size: 'wide',
    layout: 'block',
    states: ['data-state="done"', 'data-state="error"'],
    html: (lang) => `
<ul class="file-list" aria-label="${t(lang, 'Attached files', 'Arquivos anexados')}">
  <li class="file-item" data-state="done" data-dismissible>
    <div class="file-item-main">
      <span class="file-item-name">invoice-0142.pdf</span>
      <span class="file-item-meta">${t(lang, 'Sent, 240 KB', 'Enviado, 240 KB')}</span>
    </div>
    <button type="button" class="close" data-dismiss aria-label="${t(lang, 'Remove invoice-0142.pdf', 'Remover invoice-0142.pdf')}">${closeIcon}</button>
  </li>
  <li class="file-item" data-state="error" data-dismissible>
    <div class="file-item-main">
      <span class="file-item-name">${t(lang, 'contract-scan.pdf', 'contrato-digitalizado.pdf')}</span>
      <span class="file-item-meta">${t(lang, 'Failed: larger than 10 MB', 'Falhou: maior que 10 MB')}</span>
    </div>
    <button type="button" class="close" data-dismiss aria-label="${t(lang, 'Remove contract-scan.pdf', 'Remover contrato-digitalizado.pdf')}">${closeIcon}</button>
  </li>
  <li class="file-item" data-dismissible>
    <div class="file-item-main">
      <span class="file-item-name">logo.png</span>
      <span class="file-item-meta">${t(lang, 'Uploading, 60%', 'Enviando, 60%')}</span>
      <div class="progress" role="progressbar" aria-label="${t(lang, 'Uploading logo.png', 'Enviando logo.png')}" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100" style="--value: 60%"></div>
    </div>
    <button type="button" class="close" data-dismiss aria-label="${t(lang, 'Cancel logo.png', 'Cancelar logo.png')}">${closeIcon}</button>
  </li>
</ul>`,
  },
  {
    id: 'search',
    name: l('Search box', 'Caixa de busca'),
    text: l('A search field with an icon and a shortcut hint. The label wraps the field, so it has a name.', 'Um campo de busca com ícone e dica de atalho. O label envolve o campo, então ele tem nome.'),
    covers: ['search'],
    section: 'topbar',
    layout: 'block',
    html: (lang) => `
<label class="search">
  ${icons.search}
  <input type="search" placeholder="${t(lang, 'Search customers or invoices', 'Buscar cliente ou cobrança')}" aria-label="${t(lang, 'Search', 'Buscar')}">
</label>`,
  },
  {
    id: 'combobox',
    name: l('Combobox', 'Combobox'),
    text: l('A text field with suggestions: the arrow keys open the list and move through it, and Enter chooses.', 'Um campo de texto com sugestões: as setas abrem a lista e andam por ela, e Enter escolhe.'),
    covers: ['combobox'],
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-combobox-city">${t(lang, 'Customer city', 'Cidade do cliente')}</label>
    <div data-combobox>
      <input id="cat-combobox-city" class="input" role="combobox" aria-expanded="false" aria-controls="cat-combobox-list" aria-autocomplete="list" autocomplete="off" placeholder="${t(lang, 'Type a city', 'Digite uma cidade')}">
      <div id="cat-combobox-list" role="listbox" aria-label="${t(lang, 'Cities', 'Cidades')}" hidden>
        <div role="option">Campinas</div>
        <div role="option">Curitiba</div>
        <div role="option">Porto Alegre</div>
        <div role="option" aria-disabled="true">Recife</div>
      </div>
    </div>
  </div>
</div>`,
  },
  {
    id: 'combobox-filter',
    name: l('Combobox that filters', 'Combobox que filtra'),
    text: l('The list opens and shrinks as you type, with or without accents.', 'A lista abre e encolhe enquanto se digita, com ou sem acentos.'),
    covers: ['combobox'],
    section: 'combobox',
    layout: 'block',
    html: (lang) => comboboxFilter(lang, 'cat-combobox-filter'),
  },
  {
    id: 'date-field',
    name: l('Date field', 'Campo de data'),
    text: l('A native date input with a calendar. Arrows, Page Up and Page Down move through it.', 'Um input de data nativo com um calendário. As setas, Page Up e Page Down navegam por ele.'),
    covers: ['date-field'],
    section: 'overview',
    layout: 'block',
    html: (lang) => dateField(lang, 'cat-date-due'),
  },
  {
    id: 'date-field-limits',
    name: l('Date with blocked days', 'Data com dias bloqueados'),
    text: l('Weekends and holidays are struck through, and the week starts on Monday.', 'Fins de semana e feriados aparecem riscados, e a semana começa na segunda.'),
    covers: ['date-field'],
    section: 'limits',
    layout: 'block',
    html: (lang) => dateFieldLimits(lang, 'cat-date-delivery'),
  },
  {
    id: 'date-field-states',
    name: l('Date field states', 'Estados do campo de data'),
    text: l('The error and disabled states are the ones of any input.', 'Os estados de erro e desabilitado são os de qualquer campo.'),
    covers: ['date-field'],
    section: 'states',
    layout: 'block',
    states: ['aria-invalid', 'disabled'],
    html: (lang) => dateFieldStates(lang, 'cat-date-states'),
  },
  {
    id: 'field-mask',
    name: l('Masked fields', 'Campos com máscara'),
    text: l(
      'CPF, phone and money formatted while typing or pasting, with the `@tupik/ui/js/mask` script. The form sends the formatted text; `money` adds no symbol, so the `R$` comes from `.input-addon`.',
      'CPF, telefone e dinheiro formatados ao digitar ou colar, com o script `@tupik/ui/js/mask`. O formulário envia o texto formatado; `money` não põe símbolo, então o `R$` vem do `.input-addon`.',
    ),
    covers: ['input'],
    script: '@tupik/ui/js/mask',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cat-field-mask-cpf">CPF</label>
    <input class="input" id="cat-field-mask-cpf" type="text" inputmode="numeric" maxlength="14" autocomplete="off" data-mask="cpf" value="12345678909">
  </div>
  <div class="field">
    <label class="label" for="cat-field-mask-phone">${t(lang, 'Phone', 'Telefone')}</label>
    <input class="input" id="cat-field-mask-phone" type="tel" inputmode="numeric" maxlength="15" autocomplete="tel" data-mask="phone" value="11987654321">
  </div>
  <div class="field">
    <label class="label" for="cat-field-mask-total">${t(lang, 'Invoice total', 'Total da cobrança')}</label>
    <div class="input-group">
      <span class="input-addon">R$</span>
      <input class="input" id="cat-field-mask-total" type="text" inputmode="numeric" maxlength="19" data-mask="money" value="123456">
    </div>
    <p class="hint">${t(lang, 'Submits 1.234,56: the form sends the formatted text, without the symbol.', 'Envia 1.234,56: o formulário manda o texto formatado, sem o símbolo.')}</p>
  </div>
</div>`,
  },
];

export default entries;
