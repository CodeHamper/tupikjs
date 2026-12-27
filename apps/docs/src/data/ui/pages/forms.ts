import { l } from '../../i18n';
import { fieldFeedbackSection } from '../state-sections';
import type { UiDocPage } from '../types';

/** Formulários: campos com rótulo visível, erro que diz como corrigir e ações no fim. */
const page: UiDocPage = {
  slug: 'forms',
  group: 'components',
  order: 2,
  title: l('Forms', 'Formulários'),
  description: l(
    'Visible labels, errors that say how to fix them, and actions at the end of the form.',
    'Campos com rótulo sempre visível, erro que diz como corrigir e ações no fim do formulário.',
  ),
  sections: [
    {
      id: 'field',
      title: l('Basic field', 'Campo básico'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Every field is a \`.field\`: label, control and help text stacked. The \`label\` points to the control with \`for\` and \`id\`. Use \`.hint\` to explain the format and \`.label-optional\` to mark what can stay empty.

            The controls are \`.input\`, \`.select\` and \`.textarea\`, always at the full width of the \`.field\`. To limit the width, limit the \`.field\` (or its wrapper), never the control.
            `,
            `
            Todo campo é um \`.field\`: rótulo, controle e texto de apoio empilhados. O \`label\` aponta para o controle com \`for\` e \`id\`. Use \`.hint\` para explicar o formato e \`.label-optional\` para marcar o que pode ficar em branco.

            Os controles são \`.input\`, \`.select\` e \`.textarea\`, sempre com a largura total do \`.field\`. Para limitar a largura, limite o \`.field\` (ou o elemento que o envolve), nunca o controle.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cli-nome">Customer name</label>
    <input class="input" id="cli-nome" type="text" autocomplete="name" placeholder="e.g. Boa Massa Bakery" />
  </div>
  <div class="field">
    <label class="label" for="cli-email">Billing email <span class="label-optional">(optional)</span></label>
    <input class="input" id="cli-email" type="email" autocomplete="email" aria-describedby="cli-email-hint" />
    <p class="hint" id="cli-email-hint">We send the invoice and the receipt to this address.</p>
  </div>
  <div class="field">
    <label class="label" for="cli-plano">Plan</label>
    <select class="select" id="cli-plano">
      <option>Essential, $49/month</option>
      <option>Professional, $99/month</option>
      <option>Team, $199/month</option>
    </select>
  </div>
  <div class="field">
    <label class="label" for="cli-obs">Internal notes</label>
    <textarea class="textarea" id="cli-obs" rows="3"></textarea>
  </div>
</div>`,
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="cli-nome">Nome do cliente</label>
    <input class="input" id="cli-nome" type="text" autocomplete="name" placeholder="Ex.: Padaria Boa Massa" />
  </div>
  <div class="field">
    <label class="label" for="cli-email">E-mail para cobrança <span class="label-optional">(opcional)</span></label>
    <input class="input" id="cli-email" type="email" autocomplete="email" aria-describedby="cli-email-hint" />
    <p class="hint" id="cli-email-hint">Enviamos o boleto e o comprovante para este endereço.</p>
  </div>
  <div class="field">
    <label class="label" for="cli-plano">Plano</label>
    <select class="select" id="cli-plano">
      <option>Essencial, R$ 49/mês</option>
      <option>Profissional, R$ 99/mês</option>
      <option>Equipe, R$ 199/mês</option>
    </select>
  </div>
  <div class="field">
    <label class="label" for="cli-obs">Observações internas</label>
    <textarea class="textarea" id="cli-obs" rows="3"></textarea>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'sizes',
      title: l('Sizes', 'Tamanhos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`input-sm` (32px) for filters and tables, the default (40px) for forms, and `input-lg` (48px) for search and sign-in screens. It works on `.input`; keep one size inside a form.',
            '`input-sm` (32px) para filtros e tabelas, padrão (40px) para formulários e `input-lg` (48px) para busca e telas de entrada. Funciona em `.input`; mantenha o mesmo tamanho dentro de um formulário.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-md">
  <input class="input input-sm" type="text" aria-label="Small filter" placeholder="Small" />
  <input class="input" type="text" aria-label="Default field" placeholder="Default" />
  <input class="input input-lg" type="text" aria-label="Large field" placeholder="Large" />
</div>`,
            `
<div class="stack max-w-md">
  <input class="input input-sm" type="text" aria-label="Filtro pequeno" placeholder="Pequeno" />
  <input class="input" type="text" aria-label="Campo padrão" placeholder="Padrão" />
  <input class="input input-lg" type="text" aria-label="Campo grande" placeholder="Grande" />
</div>`,
          ),
        },
      ],
    },
    {
      id: 'states',
      title: l('Error, disabled and read-only', 'Erro, desabilitado e somente leitura'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Errors have no class of their own: mark the control with \`aria-invalid="true"\` and link the message with \`aria-describedby\`. The border turns red and screen readers announce the problem. Native \`:user-invalid\` gets the same border, and the message element can use \`.field-error\` or the \`[data-field-error]\` / \`[data-error-for]\` markers created by \`enhanceForms()\`.

            \`disabled\` fades and blocks the field; \`readonly\` keeps the value selectable and copyable, on a neutral background. Use \`readonly\` for data people need to read, such as a payment link.
            `,
            `
            O erro não usa classe: marque o controle com \`aria-invalid="true"\` e ligue a mensagem com \`aria-describedby\`. A borda fica vermelha e leitores de tela anunciam o problema. O \`:user-invalid\` nativo ganha a mesma borda, e o elemento de mensagem aceita \`.field-error\` ou os marcadores \`[data-field-error]\` / \`[data-error-for]\` criados pelo \`enhanceForms()\`.

            \`disabled\` esmaece e bloqueia; \`readonly\` mantém o valor selecionável e copiável, com fundo neutro. Use \`readonly\` para dados que a pessoa precisa ler, como um link de pagamento.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="err-cnpj">Tax ID (CNPJ)</label>
    <input class="input" id="err-cnpj" type="text" inputmode="numeric" value="12.345.678/0001" aria-invalid="true" aria-describedby="err-cnpj-msg" />
    <p class="field-error" id="err-cnpj-msg">The tax ID has 14 digits. You are missing 2: check the number on the registration card.</p>
  </div>
  <div class="field">
    <label class="label" for="est-desab">Current plan</label>
    <input class="input" id="est-desab" type="text" value="Professional" disabled />
  </div>
  <div class="field">
    <label class="label" for="est-link">Payment link</label>
    <input class="input" id="est-link" type="text" value="https://pay.example.com/c/8f3k2" readonly />
  </div>
</div>`,
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="err-cnpj">CNPJ</label>
    <input class="input" id="err-cnpj" type="text" inputmode="numeric" value="12.345.678/0001" aria-invalid="true" aria-describedby="err-cnpj-msg" />
    <p class="field-error" id="err-cnpj-msg">O CNPJ tem 14 dígitos. Faltam 2: confira o número no cartão do CNPJ.</p>
  </div>
  <div class="field">
    <label class="label" for="est-desab">Plano atual</label>
    <input class="input" id="est-desab" type="text" value="Profissional" disabled />
  </div>
  <div class="field">
    <label class="label" for="est-link">Link de pagamento</label>
    <input class="input" id="est-link" type="text" value="https://pague.exemplo.com.br/c/8f3k2" readonly />
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'icon-affixes',
      title: l('Icon, prefix and suffix', 'Ícone, prefixo e sufixo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.input-icon\` places a decorative icon inside the field (search, email). The icon is \`aria-hidden\`: the label is still required, even when it is visually hidden with \`sr-only\` in search boxes.

            \`.input-group\` joins the field to an \`.input-addon\` before or after it: currency, domain, unit.
            `,
            `
            \`.input-icon\` coloca um ícone decorativo dentro do campo (busca, e-mail). O ícone é \`aria-hidden\`: o rótulo continua obrigatório, mesmo que visualmente oculto com \`sr-only\` em buscas.

            \`.input-group\` junta o campo a um \`.input-addon\` antes ou depois: moeda, domínio, unidade.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label sr-only" for="ig-busca">Search customers</label>
    <div class="input-icon">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input class="input" id="ig-busca" type="search" placeholder="Search by name or tax ID" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="ig-valor">Invoice amount</label>
    <div class="input-group">
      <span class="input-addon">$</span>
      <input class="input" id="ig-valor" type="text" inputmode="decimal" value="149.90" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="ig-site">Your page address</label>
    <div class="input-group">
      <span class="input-addon">https://</span>
      <input class="input" id="ig-site" type="text" value="boamassa" />
      <span class="input-addon">.example.com</span>
    </div>
  </div>
</div>`,
            `
<div class="stack max-w-md">
  <div class="field">
    <label class="label sr-only" for="ig-busca">Buscar cliente</label>
    <div class="input-icon">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input class="input" id="ig-busca" type="search" placeholder="Buscar cliente por nome ou CNPJ" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="ig-valor">Valor da cobrança</label>
    <div class="input-group">
      <span class="input-addon">R$</span>
      <input class="input" id="ig-valor" type="text" inputmode="decimal" value="149,90" />
    </div>
  </div>
  <div class="field">
    <label class="label" for="ig-site">Endereço da sua página</label>
    <div class="input-group">
      <span class="input-addon">https://</span>
      <input class="input" id="ig-site" type="text" value="padariaboamassa" />
      <span class="input-addon">.exemplo.com.br</span>
    </div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'choices',
      title: l('Checkbox, radio and options', 'Checkbox, radio e opções'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Wrap the control and its text in a `<label class="choice">`: the whole row is the click target. `.choice-description` adds a quieter explanation. Use `checkbox` for several answers and `radio` (same `name`) for one.\n\nGroup them with `<fieldset>` and `<legend class="label">`, so screen readers announce the question before each option.',
            'Envolva o controle e o texto num `<label class="choice">`: a área clicável é a linha toda. `.choice-description` acrescenta uma explicação em tom mais discreto. Use `checkbox` para várias respostas e `radio` (mesmo `name`) para uma só.\n\nAgrupe com `<fieldset>` e `<legend class="label">`, para que leitores de tela anunciem a pergunta antes de cada opção.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid gap-6 md:grid-cols-2">
  <fieldset class="field">
    <legend class="label">Notify the team when</legend>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="aviso" checked />
      <span>An invoice is paid</span>
    </label>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="aviso" />
      <span>
        An invoice is overdue
        <span class="choice-description">We send it the day after the due date.</span>
      </span>
    </label>
  </fieldset>
  <fieldset class="field">
    <legend class="label">How you get paid</legend>
    <label class="choice">
      <input class="radio" type="radio" name="forma" checked />
      <span>Pix</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="forma" />
      <span>Bank slip</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="forma" />
      <span>
        Credit card
        <span class="choice-description">2.9% fee per transaction.</span>
      </span>
    </label>
  </fieldset>
</div>`,
            `
<div class="grid gap-6 md:grid-cols-2">
  <fieldset class="field">
    <legend class="label">Avisar a equipe quando</legend>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="aviso" checked />
      <span>Uma cobrança for paga</span>
    </label>
    <label class="choice">
      <input class="checkbox" type="checkbox" name="aviso" />
      <span>
        Uma cobrança vencer
        <span class="choice-description">Enviamos no dia seguinte ao vencimento.</span>
      </span>
    </label>
  </fieldset>
  <fieldset class="field">
    <legend class="label">Forma de recebimento</legend>
    <label class="choice">
      <input class="radio" type="radio" name="forma" checked />
      <span>Pix</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="forma" />
      <span>Boleto</span>
    </label>
    <label class="choice">
      <input class="radio" type="radio" name="forma" />
      <span>
        Cartão de crédito
        <span class="choice-description">Taxa de 2,9% por transação.</span>
      </span>
    </label>
  </fieldset>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'choice-card',
      title: l('Option cards', 'Cartões de opção'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'When each option needs a title and an explanation (plans, delivery types), use `.choice-card` instead of `.choice`. The border highlights the selected option, with no JavaScript.',
            'Quando cada opção precisa de título e explicação (planos, tipos de entrega), use `.choice-card` no lugar de `.choice`. A borda destaca a opção marcada, sem JavaScript.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<fieldset class="field">
  <legend class="label">How should we issue the receipt?</legend>
  <div class="grid gap-3 md:grid-cols-2">
    <label class="choice-card">
      <input class="radio" type="radio" name="nota" checked />
      <span>
        <span class="font-semibold">Automatic</span>
        <span class="choice-description">We issue it as soon as the payment is confirmed.</span>
      </span>
    </label>
    <label class="choice-card">
      <input class="radio" type="radio" name="nota" />
      <span>
        <span class="font-semibold">Manual</span>
        <span class="choice-description">You review each invoice before it is issued.</span>
      </span>
    </label>
  </div>
</fieldset>`,
            `
<fieldset class="field">
  <legend class="label">Como você quer emitir a nota?</legend>
  <div class="grid gap-3 md:grid-cols-2">
    <label class="choice-card">
      <input class="radio" type="radio" name="nota" checked />
      <span>
        <span class="font-semibold">Automática</span>
        <span class="choice-description">Emitimos a nota assim que o pagamento é confirmado.</span>
      </span>
    </label>
    <label class="choice-card">
      <input class="radio" type="radio" name="nota" />
      <span>
        <span class="font-semibold">Manual</span>
        <span class="choice-description">Você revisa cada cobrança antes de emitir.</span>
      </span>
    </label>
  </div>
</fieldset>`,
          ),
        },
      ],
    },
    {
      id: 'switch-range',
      title: l('Switch and range', 'Interruptor e faixa'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Use \`.switch\` for a preference that takes effect right away (on or off), with no save button. Use \`role="switch"\` on an \`input type="checkbox"\` and keep the label beside it. If the change only applies after saving, prefer a \`checkbox\`.

            \`.range\` suits approximate values, such as a discount limit. Show the chosen value as text, and keep a number field too when precision matters.
            `,
            `
            \`.switch\` é para uma preferência que entra em vigor na hora (ligar ou desligar), sem botão de salvar. Use \`role="switch"\` num \`input type="checkbox"\` e mantenha o rótulo ao lado. Se a mudança só vale depois de salvar, prefira \`checkbox\`.

            \`.range\` serve para valores aproximados, como um limite de desconto. Mostre o valor escolhido em texto, e mantenha também um campo numérico quando a precisão importar.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-md">
  <label class="choice">
    <input class="switch" type="checkbox" role="switch" checked />
    <span>
      Automatic due date reminder
      <span class="choice-description">Sent by email 2 days before.</span>
    </span>
  </label>
  <div class="field">
    <label class="label" for="rg-desc">Maximum discount for paying upfront</label>
    <input class="range" id="rg-desc" type="range" min="0" max="20" value="5" />
    <p class="hint">From 0% to 20%. Current value: 5%.</p>
  </div>
</div>`,
            `
<div class="stack max-w-md">
  <label class="choice">
    <input class="switch" type="checkbox" role="switch" checked />
    <span>
      Lembrete automático de vencimento
      <span class="choice-description">Enviado por e-mail 2 dias antes.</span>
    </span>
  </label>
  <div class="field">
    <label class="label" for="rg-desc">Desconto máximo para pagamento à vista</label>
    <input class="range" id="rg-desc" type="range" min="0" max="20" value="5" />
    <p class="hint">De 0% a 20%. Valor atual: 5%.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'field-row',
      title: l('Fields side by side', 'Campos lado a lado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.field-row` puts related fields on the same line from medium screens up, and stacks them on phones. Use it for pairs such as first and last name, city and state, expiry and security code.',
            '`.field-row` coloca campos relacionados na mesma linha em telas médias e maiores, e empilha no celular. Use para pares como nome e sobrenome, cidade e estado, validade e CVV.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-xl">
  <div class="field-row">
    <div class="field">
      <label class="label" for="lin-cidade">City</label>
      <input class="input" id="lin-cidade" type="text" autocomplete="address-level2" />
    </div>
    <div class="field">
      <label class="label" for="lin-uf">State</label>
      <select class="select" id="lin-uf" autocomplete="address-level1">
        <option>São Paulo</option>
        <option>Minas Gerais</option>
        <option>Paraná</option>
      </select>
    </div>
  </div>
</div>`,
            `
<div class="stack max-w-xl">
  <div class="field-row">
    <div class="field">
      <label class="label" for="lin-cidade">Cidade</label>
      <input class="input" id="lin-cidade" type="text" autocomplete="address-level2" />
    </div>
    <div class="field">
      <label class="label" for="lin-uf">Estado</label>
      <select class="select" id="lin-uf" autocomplete="address-level1">
        <option>São Paulo</option>
        <option>Minas Gerais</option>
        <option>Paraná</option>
      </select>
    </div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'settings',
      title: l('Full settings screen', 'Tela de configurações completa'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.form-section` splits a form into blocks: title and description on the left (`.form-section-title`, `.form-section-description`), fields on the right. On wide screens they sit in two columns. `.form-actions` closes the form with the buttons aligned to the right.',
            '`.form-section` divide o formulário em blocos: título e descrição à esquerda (`.form-section-title`, `.form-section-description`), campos à direita. Em telas largas ficam em duas colunas. `.form-actions` fecha o formulário com os botões alinhados à direita.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<form class="max-w-5xl" onsubmit="return false">
  <div class="form-section">
    <div>
      <h3 class="form-section-title">Company details</h3>
      <p class="form-section-description">They appear on the invoices and receipts your customers get.</p>
    </div>
    <div class="stack">
      <div class="field">
        <label class="label" for="cfg-razao">Legal name</label>
        <input class="input" id="cfg-razao" type="text" value="Boa Massa Bakery Ltd" />
      </div>
      <div class="field-row">
        <div class="field">
          <label class="label" for="cfg-cnpj">Tax ID (CNPJ)</label>
          <input class="input" id="cfg-cnpj" type="text" inputmode="numeric" value="12.345.678/0001-90" />
        </div>
        <div class="field">
          <label class="label" for="cfg-tel">Phone <span class="label-optional">(optional)</span></label>
          <input class="input" id="cfg-tel" type="tel" autocomplete="tel" />
        </div>
      </div>
    </div>
  </div>
  <div class="form-section">
    <div>
      <h3 class="form-section-title">Notifications</h3>
      <p class="form-section-description">Choose what reaches your team's inbox.</p>
    </div>
    <div class="stack">
      <label class="choice">
        <input class="switch" type="checkbox" role="switch" checked />
        <span>Weekly billing summary</span>
      </label>
      <label class="choice">
        <input class="switch" type="checkbox" role="switch" />
        <span>Alert when a customer opens an invoice</span>
      </label>
    </div>
  </div>
  <div class="form-actions">
    <button class="btn" type="button">Cancel</button>
    <button class="btn btn-primary" type="submit">Save changes</button>
  </div>
</form>`,
            `
<form class="max-w-5xl" onsubmit="return false">
  <div class="form-section">
    <div>
      <h3 class="form-section-title">Dados da empresa</h3>
      <p class="form-section-description">Aparecem nas cobranças e notas que seus clientes recebem.</p>
    </div>
    <div class="stack">
      <div class="field">
        <label class="label" for="cfg-razao">Razão social</label>
        <input class="input" id="cfg-razao" type="text" value="Boa Massa Panificadora Ltda" />
      </div>
      <div class="field-row">
        <div class="field">
          <label class="label" for="cfg-cnpj">CNPJ</label>
          <input class="input" id="cfg-cnpj" type="text" inputmode="numeric" value="12.345.678/0001-90" />
        </div>
        <div class="field">
          <label class="label" for="cfg-tel">Telefone <span class="label-optional">(opcional)</span></label>
          <input class="input" id="cfg-tel" type="tel" autocomplete="tel" />
        </div>
      </div>
    </div>
  </div>
  <div class="form-section">
    <div>
      <h3 class="form-section-title">Notificações</h3>
      <p class="form-section-description">Escolha o que chega na caixa de entrada da sua equipe.</p>
    </div>
    <div class="stack">
      <label class="choice">
        <input class="switch" type="checkbox" role="switch" checked />
        <span>Resumo semanal de cobranças</span>
      </label>
      <label class="choice">
        <input class="switch" type="checkbox" role="switch" />
        <span>Aviso quando um cliente abrir a cobrança</span>
      </label>
    </div>
  </div>
  <div class="form-actions">
    <button class="btn" type="button">Cancelar</button>
    <button class="btn btn-primary" type="submit">Salvar alterações</button>
  </div>
</form>`,
          ),
        },
      ],
    },
    fieldFeedbackSection,
    {
      id: 'script-errors',
      title: l('Errors from your script', 'Erros a partir do seu script'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            When the server answers 400 or 422, or your own check fails, call \`TupikUI.setErrors(form, errors)\` from \`ui.js\`. \`errors\` has the \`name\` of each field and its message, in one of these formats:

            - an object: \`{ email: 'Use a work email' }\`;
            - a \`Map\`, or an array of pairs: \`[['email', 'Use a work email']]\`.

            A message is a text or an array of texts, joined with a space. An empty one, \`null\` or \`undefined\` is skipped, and \`errors\` itself may be \`null\` or \`undefined\`, which means no errors. Anything else, such as a list of objects, has to be converted first.

            What it does:

            - Each field gets \`aria-invalid="true"\`, and its message joins the \`aria-describedby\` it already had. The message goes into \`[data-error-for="<name>"]\`; without one, a \`<span data-field-error>\` is created after the control.
            - With a \`[data-error-summary]\` in the form, every message is listed there too. It is shown if it was \`hidden\`, gets \`role="alert"\` and takes the focus. Without it, the focus goes to the first invalid field, in the order of \`errors\`.
            - The field is the first control of the form with that \`name\` that is not \`type="hidden"\`. A control outside the form, linked by \`form="id"\`, counts too.
            - A name with no field goes to the summary, and to its \`[data-error-for]\` if there is one. **With neither, the message is not shown anywhere**: keep a \`[data-error-summary]\` in every form whose server can refuse something that is not a field.
            - Messages are written as text, never as HTML.

            \`TupikUI.clearErrors(form)\` puts every attribute back as it was, and the elements and text that were inside each message. Each \`setErrors\` clears the errors before it, so an empty object clears them all.

            **Nothing here runs on its own.** The script does not validate, send the form or read the answer: your code calls it. In a site made with \`@tupik/pages\`, \`enhanceForms()\` already marks the fields; do not use both on the same form.
            `,
            `
            Quando o servidor responde 400 ou 422, ou a sua própria conferência falha, chame \`TupikUI.setErrors(form, errors)\`, do \`ui.js\`. \`errors\` traz o \`name\` de cada campo e a mensagem dele, num destes formatos:

            - um objeto: \`{ email: 'Use um e-mail de trabalho' }\`;
            - um \`Map\`, ou um array de pares: \`[['email', 'Use um e-mail de trabalho']]\`.

            A mensagem é um texto ou um array de textos, unidos com um espaço. Vazia, \`null\` ou \`undefined\`, ela é pulada, e o próprio \`errors\` pode ser \`null\` ou \`undefined\`, que valem por nenhum erro. Qualquer outro formato, como uma lista de objetos, precisa ser convertido antes.

            O que ele faz:

            - Cada campo ganha \`aria-invalid="true"\`, e a mensagem se junta ao \`aria-describedby\` que ele já tinha. A mensagem vai para \`[data-error-for="<name>"]\`; sem um, um \`<span data-field-error>\` é criado depois do controle.
            - Com um \`[data-error-summary]\` no formulário, todas as mensagens também são listadas nele. Ele aparece se estava \`hidden\`, ganha \`role="alert"\` e recebe o foco. Sem ele, o foco vai para o primeiro campo inválido, na ordem de \`errors\`.
            - O campo é o primeiro controle do formulário com aquele \`name\` que não seja \`type="hidden"\`. Um controle fora do formulário, ligado por \`form="id"\`, também conta.
            - Um nome sem campo vai para o resumo e para o \`[data-error-for]\` dele, se houver. **Sem nenhum dos dois, a mensagem não aparece em lugar nenhum**: mantenha um \`[data-error-summary]\` em todo formulário cujo servidor possa recusar algo que não é um campo.
            - As mensagens são escritas como texto, nunca como HTML.

            \`TupikUI.clearErrors(form)\` devolve cada atributo ao que era, e também os elementos e o texto que estavam dentro de cada mensagem. Cada \`setErrors\` limpa os erros anteriores, então um objeto vazio limpa todos.

            **Nada aqui roda sozinho.** O script não valida, não envia o formulário nem lê a resposta: quem chama é o seu código. Num site feito com \`@tupik/pages\`, o \`enhanceForms()\` já marca os campos; não use os dois no mesmo formulário.
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 420,
          html: l(
            `
<form class="stack max-w-md" action="/signup" method="post" novalidate>
  <div class="alert alert-danger block" data-error-summary hidden>
    <p class="alert-title">Check these fields</p>
  </div>
  <div class="field">
    <label class="label" for="signup-name">Company name</label>
    <input class="input" id="signup-name" name="name" type="text" autocomplete="organization" />
    <p data-error-for="name"></p>
  </div>
  <div class="field">
    <label class="label" for="signup-email">Work email</label>
    <input class="input" id="signup-email" name="email" type="email" autocomplete="email" aria-describedby="signup-email-hint" />
    <p class="hint" id="signup-email-hint">We send the receipts here.</p>
    <p data-error-for="email"></p>
  </div>
  <button class="btn btn-primary" type="submit">Create account</button>
</form>
<script type="module">
  const form = document.querySelector('form[action="/signup"]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const errors = {};
    if (!data.get('name')) errors.name = 'Write the name of the company.';
    if (!String(data.get('email')).includes('@')) errors.email = 'Use an email like name@company.com.';
    window.TupikUI.setErrors(form, errors);
  });
</script>`,
            `
<form class="stack max-w-md" action="/cadastro" method="post" novalidate>
  <div class="alert alert-danger block" data-error-summary hidden>
    <p class="alert-title">Confira estes campos</p>
  </div>
  <div class="field">
    <label class="label" for="cadastro-nome-pt">Nome da empresa</label>
    <input class="input" id="cadastro-nome-pt" name="name" type="text" autocomplete="organization" />
    <p data-error-for="name"></p>
  </div>
  <div class="field">
    <label class="label" for="cadastro-email-pt">E-mail de trabalho</label>
    <input class="input" id="cadastro-email-pt" name="email" type="email" autocomplete="email" aria-describedby="cadastro-email-dica-pt" />
    <p class="hint" id="cadastro-email-dica-pt">Os recibos chegam aqui.</p>
    <p data-error-for="email"></p>
  </div>
  <button class="btn btn-primary" type="submit">Criar conta</button>
</form>
<script type="module">
  const form = document.querySelector('form[action="/cadastro"]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const errors = {};
    if (!data.get('name')) errors.name = 'Escreva o nome da empresa.';
    if (!String(data.get('email')).includes('@')) errors.email = 'Use um e-mail como nome@empresa.com.br.';
    window.TupikUI.setErrors(form, errors);
  });
</script>`,
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          title: l('With the answer of the server', 'Com a resposta do servidor'),
          code: `const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });

if (response.status === 400 || response.status === 422) {
  // Turn the body of your API into { field: message }. Without errors in it, nothing is marked: show your own message.
  const { errors } = await response.json();
  window.TupikUI.setErrors(form, errors);
} else {
  window.TupikUI.clearErrors(form);
}`,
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
            - Every field has a visible \`label\`, linked by \`for\` and \`id\`. A placeholder is an example of the format, not a label: it disappears when you type. Use \`sr-only\` on the label only for icon search boxes.
            - An error message says what to do: "Use an email like name@company.com", not "Invalid email". Mark the field with \`aria-invalid="true"\` and link the text with \`aria-describedby\`.
            - Mark what is optional with \`.label-optional\`; do not mark required fields with an asterisk without explaining it.
            - Group options with \`fieldset\` and \`legend\`. Keep related fields together; separate different topics with \`.form-section\`.
            - The primary button goes last, in \`.form-actions\`, on the right. One \`btn-primary\` per form, with a clear verb: "Save changes", "Create invoice".
            - Use the right \`input\` type (\`email\`, \`tel\`, \`search\`) and \`autocomplete\` to help the phone keyboard and autofill.
            - Do not change the field height with utilities; use \`input-sm\` or \`input-lg\`.
            - Do not use \`disabled\` for data people need to copy; use \`readonly\`.
            `,
            `
            - Todo campo tem \`label\` visível, ligado por \`for\` e \`id\`. Placeholder é exemplo de formato, não rótulo: ele some ao digitar. Só use \`sr-only\` no rótulo de buscas com ícone.
            - Mensagem de erro diz o que fazer: "Use um e-mail como nome@empresa.com.br", não "E-mail inválido". Marque o campo com \`aria-invalid="true"\` e ligue o texto com \`aria-describedby\`.
            - Marque o que é opcional com \`.label-optional\`; não marque o que é obrigatório com asterisco sem explicar.
            - Agrupe opções com \`fieldset\` e \`legend\`. Campos relacionados ficam juntos; separe assuntos diferentes com \`.form-section\`.
            - O botão primário fica no fim, em \`.form-actions\`, à direita. Uma só \`btn-primary\` por formulário, com verbo claro: "Salvar alterações", "Criar cobrança".
            - Use o tipo certo de \`input\` (\`email\`, \`tel\`, \`search\`) e \`autocomplete\` para ajudar o teclado do celular e o preenchimento automático.
            - Não ajuste a altura do campo com utilitários; use \`input-sm\` ou \`input-lg\`.
            - Não use \`disabled\` para dado que a pessoa precisa copiar; use \`readonly\`.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
