import { l } from '../../i18n';
import { icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Formulários básicos: campos, tamanhos, estados, ícones, escolhas, interruptor, faixa e seções. */

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'input-sizes',
    name: l('Input sizes', 'Tamanhos do input'),
    text: l('Three heights for the input: small for filters, default for forms and large for search.', 'Três alturas para o input: pequeno para filtros, padrão para formulários e grande para busca.'),
    covers: ['input'],
    section: 'sizes',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-md">
  <input class="input input-sm" type="text" aria-label="${t(lang, 'Small filter', 'Filtro pequeno')}" placeholder="${t(lang, 'Small', 'Pequeno')}" />
  <input class="input" type="text" aria-label="${t(lang, 'Default field', 'Campo padrão')}" placeholder="${t(lang, 'Default', 'Padrão')}" />
  <input class="input input-lg" type="text" aria-label="${t(lang, 'Large field', 'Campo grande')}" placeholder="${t(lang, 'Large', 'Grande')}" />
  <select class="select" aria-label="${t(lang, 'Plan', 'Plano')}">
    <option>${t(lang, 'Essential, $49/month', 'Essencial, R$ 49/mês')}</option>
    <option>${t(lang, 'Professional, $99/month', 'Profissional, R$ 99/mês')}</option>
  </select>
  <textarea class="textarea" rows="2" aria-label="${t(lang, 'Internal notes', 'Observações internas')}"></textarea>
</div>`,
  },
  {
    id: 'input-states',
    name: l('Input states', 'Estados do input'),
    text: l('Invalid with the message that says how to fix it, valid, disabled and read-only.', 'Inválido com a mensagem que diz como corrigir, válido, desabilitado e somente leitura.'),
    covers: ['input'],
    section: 'states',
    states: ['aria-invalid', 'data-valid', 'disabled', 'readonly'],
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="grid gap-6 md:grid-cols-2">
  <div class="field">
    <label class="label" for="cat-input-states-cnpj">${t(lang, 'Tax ID (CNPJ)', 'CNPJ')}</label>
    <input class="input" id="cat-input-states-cnpj" type="text" inputmode="numeric" value="12.345.678/0001" aria-invalid="true" aria-describedby="cat-input-states-cnpj-msg" />
    <p class="field-error" id="cat-input-states-cnpj-msg">${t(lang, 'The tax ID has 14 digits. You are missing 2.', 'O CNPJ tem 14 dígitos. Faltam 2.')}</p>
  </div>
  <div class="field">
    <label class="label" for="cat-input-states-slug">${t(lang, 'Page address', 'Endereço da página')}</label>
    <input class="input" id="cat-input-states-slug" type="text" value="star-bakery" data-valid="true" aria-describedby="cat-input-states-slug-ok" />
    <p class="field-success" id="cat-input-states-slug-ok">${t(lang, 'This address is available.', 'Este endereço está disponível.')}</p>
  </div>
  <div class="field">
    <label class="label" for="cat-input-states-plano">${t(lang, 'Current plan', 'Plano atual')}</label>
    <input class="input" id="cat-input-states-plano" type="text" value="${t(lang, 'Professional', 'Profissional')}" disabled />
    <p class="hint">${t(lang, 'Only the account owner changes the plan.', 'Só o titular da conta troca o plano.')}</p>
  </div>
  <div class="field">
    <label class="label" for="cat-input-states-link">${t(lang, 'Payment link', 'Link de pagamento')}</label>
    <input class="input" id="cat-input-states-link" type="text" value="https://pay.example.com/c/8f3k2" readonly />
    <p class="hint">${t(lang, 'Copy it and send it to the customer.', 'Copie e envie ao cliente.')}</p>
  </div>
</div>`,
  },
  {
    id: 'field-count',
    name: l('Character count', 'Contagem de caracteres'),
    text: l('A counter under the field that warns near the limit without blocking the typing.', 'Um contador sob o campo que avisa perto do limite sem bloquear a digitação.'),
    covers: ['field'],
    section: 'field-feedback',
    layout: 'block',
    html: (lang) => `
<div class="field">
  <label class="label" for="cat-field-count-note">${t(lang, 'Note on the invoice', 'Observação na cobrança')}</label>
  <textarea class="textarea" id="cat-field-count-note" rows="3" aria-describedby="cat-field-count-note-count">${t(lang, 'Payment by bank transfer until the 10th. After that date, a 2% fee applies.', 'Pagamento por Pix até o dia 10. Depois dessa data, há multa de 2% sobre o valor.')}</textarea>
  <span class="field-count" id="cat-field-count-note-count" data-count-for="cat-field-count-note" data-max="100"></span>
</div>`,
  },
  {
    id: 'field-basic',
    name: l('Field', 'Campo'),
    text: l('A label, the control and a help text, stacked. The optional mark tells what can stay empty.', 'Um rótulo, o controle e um texto de apoio, empilhados. A marca de opcional diz o que pode ficar em branco.'),
    covers: ['field'],
    section: 'field',
    layout: 'block',
    html: (lang) => `
<div class="stack">
  <div class="field">
    <label class="label" for="cat-field-basic-nome">${t(lang, 'Customer name', 'Nome do cliente')}</label>
    <input class="input" id="cat-field-basic-nome" type="text" autocomplete="name" placeholder="${t(lang, 'e.g. Boa Massa Bakery', 'Ex.: Padaria Boa Massa')}" />
  </div>
  <div class="field">
    <label class="label" for="cat-field-basic-email">${t(lang, 'Billing email', 'E-mail para cobrança')} <span class="label-optional">${t(lang, '(optional)', '(opcional)')}</span></label>
    <input class="input" id="cat-field-basic-email" type="email" autocomplete="email" aria-describedby="cat-field-basic-email-hint" />
    <p class="hint" id="cat-field-basic-email-hint">${t(lang, 'We send the invoice to this address.', 'Enviamos a cobrança para este endereço.')}</p>
  </div>
</div>`,
  },
  {
    id: 'input-icon',
    name: l('Input with icon', 'Input com ícone'),
    text: l('A decorative icon inside the field. The search box keeps a visible-to-screen-readers label.', 'Um ícone decorativo dentro do campo. A busca mantém um rótulo que os leitores de tela anunciam.'),
    covers: ['input-icon'],
    section: 'icon-affixes',
    layout: 'block',
    html: (lang) => `
<div class="stack">
  <div class="field">
    <label class="label sr-only" for="cat-input-icon-busca">${t(lang, 'Search customers', 'Buscar cliente')}</label>
    <div class="input-icon">
      ${icons.search}
      <input class="input" id="cat-input-icon-busca" type="search" placeholder="${t(lang, 'Search by name or tax ID', 'Buscar por nome ou CNPJ')}" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="cat-input-icon-email">${t(lang, 'Contact email', 'E-mail de contato')}</label>
    <div class="input-icon">
      ${icons.mail}
      <input class="input" id="cat-input-icon-email" type="email" autocomplete="email" placeholder="${t(lang, 'name@company.com', 'nome@empresa.com.br')}" />
    </div>
  </div>
</div>`,
  },
  {
    id: 'input-group',
    name: l('Input group', 'Grupo de input'),
    text: l('An addon before or after the field: a currency sign, a fixed part of an address.', 'Um complemento antes ou depois do campo: o sinal da moeda, uma parte fixa de um endereço.'),
    covers: ['input-group'],
    section: 'icon-affixes',
    layout: 'block',
    html: (lang) => `
<div class="stack">
  <div class="field">
    <label class="label" for="cat-input-group-valor">${t(lang, 'Invoice amount', 'Valor da cobrança')}</label>
    <div class="input-group">
      <span class="input-addon">${t(lang, '$', 'R$')}</span>
      <input class="input" id="cat-input-group-valor" type="text" inputmode="decimal" value="${t(lang, '149.90', '149,90')}" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="cat-input-group-site">${t(lang, 'Your page address', 'Endereço da sua página')}</label>
    <div class="input-group">
      <span class="input-addon">https://</span>
      <input class="input" id="cat-input-group-site" type="text" value="${t(lang, 'boamassa', 'padariaboamassa')}" aria-describedby="cat-input-group-site-hint" />
      <span class="input-addon">${t(lang, '.example.com', '.exemplo.com.br')}</span>
    </div>
    <p class="hint" id="cat-input-group-site-hint">${t(lang, 'Your customers open this page to pay.', 'Seus clientes abrem esta página para pagar.')}</p>
  </div>
</div>`,
  },
  {
    id: 'checkbox-group',
    name: l('Checkbox and radio', 'Checkbox e radio'),
    text: l('Checkboxes for several answers and radios for one, each row a single click target.', 'Checkboxes para várias respostas e radios para uma só, e cada linha inteira é uma área clicável.'),
    covers: ['checkbox-radio', 'choice'],
    section: 'choices',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="grid gap-6 md:grid-cols-2">
  <fieldset class="field">
    <legend class="label">${t(lang, 'Notify the team when', 'Avisar a equipe quando')}</legend>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="cat-checkbox-group-aviso-${lang}" checked />
      <span>${t(lang, 'An invoice is paid', 'Uma cobrança for paga')}</span>
    </label>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="cat-checkbox-group-aviso-${lang}" />
      <span>
        ${t(lang, 'An invoice is overdue', 'Uma cobrança vencer')}
        <span class="choice-description">${t(lang, 'We send it the day after the due date.', 'Enviamos no dia seguinte ao vencimento.')}</span>
      </span>
    </label>
  </fieldset>
  <fieldset class="field">
    <legend class="label">${t(lang, 'How you get paid', 'Forma de recebimento')}</legend>
    <label class="choice">
      <input class="radio" type="radio" name="cat-checkbox-group-forma-${lang}" checked />
      <span>Pix</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="cat-checkbox-group-forma-${lang}" />
      <span>${t(lang, 'Bank slip', 'Boleto')}</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="cat-checkbox-group-forma-${lang}" />
      <span>
        ${t(lang, 'Credit card', 'Cartão de crédito')}
        <span class="choice-description">${t(lang, '2.9% fee per transaction.', 'Taxa de 2,9% por transação.')}</span>
      </span>
    </label>
  </fieldset>
</div>`,
  },
  {
    id: 'choice-card',
    name: l('Option cards', 'Cartões de opção'),
    text: l('Options with a title and an explanation; the checked card gets the highlighted border.', 'Opções com título e explicação; o cartão marcado ganha a borda destacada.'),
    covers: ['choice-card'],
    section: 'choice-card',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<fieldset class="field">
  <legend class="label">${t(lang, 'How should we issue the receipt?', 'Como você quer emitir a nota?')}</legend>
  <div class="grid gap-3 md:grid-cols-2">
    <label class="choice-card">
      <input class="radio" type="radio" name="cat-choice-card-nota-${lang}" checked />
      <span>
        <span class="font-semibold">${t(lang, 'Automatic', 'Automática')}</span>
        <span class="choice-description">${t(lang, 'We issue it as soon as the payment is confirmed.', 'Emitimos assim que o pagamento é confirmado.')}</span>
      </span>
    </label>
    <label class="choice-card">
      <input class="radio" type="radio" name="cat-choice-card-nota-${lang}" />
      <span>
        <span class="font-semibold">${t(lang, 'Manual', 'Manual')}</span>
        <span class="choice-description">${t(lang, 'You review each invoice before it is issued.', 'Você revisa cada cobrança antes de emitir.')}</span>
      </span>
    </label>
  </div>
</fieldset>`,
  },
  {
    id: 'switch',
    name: l('Switch', 'Interruptor'),
    text: l('A setting that takes effect right away, with no save button. Role switch tells it is on or off.', 'Uma configuração que vale na hora, sem botão de salvar. O papel switch informa se está ligada ou desligada.'),
    covers: ['switch'],
    section: 'switch-range',
    states: ['checked', 'disabled'],
    layout: 'block',
    html: (lang) => `
<div class="stack">
  <label class="choice">
    <input class="switch" type="checkbox" role="switch" checked />
    <span>
      ${t(lang, 'Automatic due date reminder', 'Lembrete automático de vencimento')}
      <span class="choice-description">${t(lang, 'Sent by email 2 days before.', 'Enviado por e-mail 2 dias antes.')}</span>
    </span>
  </label>
  <label class="choice">
    <input class="switch" type="checkbox" role="switch" disabled />
    <span>
      ${t(lang, 'Card payments', 'Pagamento com cartão')}
      <span class="choice-description">${t(lang, 'Unavailable on the free plan.', 'Indisponível no plano gratuito.')}</span>
    </span>
  </label>
</div>`,
  },
  {
    id: 'range',
    name: l('Range', 'Faixa'),
    text: l('A slider for an approximate value. The chosen value is written in text next to it.', 'Um controle deslizante para um valor aproximado. O valor escolhido aparece em texto ao lado.'),
    covers: ['range'],
    section: 'switch-range',
    layout: 'block',
    html: (lang) => `
<div class="field">
  <label class="label" for="cat-range-desc">${t(lang, 'Maximum discount for paying upfront', 'Desconto máximo para pagamento à vista')}</label>
  <input class="range" id="cat-range-desc" type="range" min="0" max="20" value="5" />
  <p class="hint">${t(lang, 'From 0% to 20%. Current value:', 'De 0% a 20%. Valor atual:')} <output for="cat-range-desc">5%</output></p>
</div>`,
  },
  {
    id: 'form-section',
    name: l('Form section', 'Seção de formulário'),
    text: l('A group of fields with its title on the left, and the actions closing the form on the right.', 'Um grupo de campos com o título à esquerda, e as ações fechando o formulário à direita.'),
    covers: ['form-section'],
    section: 'settings',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<form class="max-w-5xl" onsubmit="return false">
  <div class="form-section">
    <div>
      <h3 class="form-section-title">${t(lang, 'Company details', 'Dados da empresa')}</h3>
      <p class="form-section-description">${t(lang, 'They appear on the invoices your customers get.', 'Aparecem nas cobranças que seus clientes recebem.')}</p>
    </div>
    <div class="stack">
      <div class="field">
        <label class="label" for="cat-form-section-razao">${t(lang, 'Legal name', 'Razão social')}</label>
        <input class="input" id="cat-form-section-razao" type="text" value="${t(lang, 'Boa Massa Bakery Ltd', 'Boa Massa Panificadora Ltda')}" />
      </div>
      <div class="field-row">
        <div class="field">
          <label class="label" for="cat-form-section-cnpj">${t(lang, 'Tax ID (CNPJ)', 'CNPJ')}</label>
          <input class="input" id="cat-form-section-cnpj" type="text" inputmode="numeric" value="12.345.678/0001-90" />
        </div>
        <div class="field">
          <label class="label" for="cat-form-section-tel">${t(lang, 'Phone', 'Telefone')} <span class="label-optional">${t(lang, '(optional)', '(opcional)')}</span></label>
          <input class="input" id="cat-form-section-tel" type="tel" autocomplete="tel" />
        </div>
      </div>
    </div>
  </div>
  <div class="form-actions">
    <button class="btn" type="button">${t(lang, 'Cancel', 'Cancelar')}</button>
    <button class="btn btn-primary" type="submit">${t(lang, 'Save changes', 'Salvar alterações')}</button>
  </div>
</form>`,
  },
];

export default entries;
