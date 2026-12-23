import { l } from '../../i18n';
import { icon, icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Conteúdo e texto: textos longos, citação, bloco de código, diferença, divisor, ícones e acordeão. */

const checkPath = '<path d="M20 6 9 17l-5-5"/>';
const starPath = '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
const usersPath = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/>';

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'prose',
    name: l('Long text', 'Texto longo'),
    text: l('One wrapper gives headings, lists and quotes a reading measure and comfortable spacing.', 'Um invólucro dá a títulos, listas e citações uma medida de linha e um espaçamento confortável para leitura.'),
    covers: ['prose'],
    section: 'prose',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<article class="prose prose-sm">
  <p>${t(lang, 'Collecting well means agreeing on the due date up front and reminding the customer at the right moment.', 'Cobrar bem é combinar o prazo logo no início e lembrar o cliente no momento certo.')}</p>
  <h3>${t(lang, 'Before the due date', 'Antes do vencimento')}</h3>
  <p>${t(lang, 'Send a reminder <strong>three days before</strong> with the amount and the payment link.', 'Envie um lembrete <strong>três dias antes</strong> com o valor e o link de pagamento.')}</p>
  <ul>
    <li>${t(lang, 'Use the channel the customer already answers.', 'Use o canal que o cliente já costuma responder.')}</li>
    <li>${t(lang, 'Write the full amount, with the currency.', 'Escreva o valor completo, com a moeda.')}</li>
  </ul>
  <blockquote>${t(lang, 'A polite reminder recovers more than a harsh notice.', 'Um lembrete educado recupera mais do que um aviso duro.')}</blockquote>
</article>`,
  },
  {
    id: 'code-block',
    name: l('Code block and copy', 'Bloco de código e cópia'),
    text: l('A dark block with a file name in the header and a button that copies the code.', 'Um bloco escuro com o nome do arquivo no cabeçalho e um botão que copia o código.'),
    covers: ['code-block'],
    section: 'code-block',
    size: 'wide',
    layout: 'block',
    // O código é igual nos dois idiomas: o botão copia pelo seletor, e o seletor do PT aponta para o mesmo bloco.
    html: (lang) => `
<div class="code-block max-w-2xl">
  <div class="code-block-header">
    <span>reminder.js</span>
    <button type="button" data-copy="#cat-code-block-snippet" data-copied-label="${t(lang, 'Code copied', 'Código copiado')}">${t(lang, 'Copy', 'Copiar')}</button>
  </div>
  <pre id="cat-code-block-snippet" tabindex="0" role="group" aria-label="${t(lang, 'Reminder code', 'Código do lembrete')}"><code>const days = 3;
sendReminder({ channel: 'email', daysBefore: days });</code></pre>
</div>`,
  },
  {
    id: 'diff',
    name: l('Diff', 'Diferença'),
    text: l('What changed between two versions of a message: added, removed and context lines.', 'O que mudou entre duas versões de uma mensagem: linhas adicionadas, removidas e de contexto.'),
    covers: ['diff'],
    section: 'diff',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="code-block max-w-2xl">
  <div class="code-block-header"><span>${t(lang, 'reminder.txt', 'lembrete.txt')}</span><span>+2 -1</span></div>
  <div class="diff" role="group" aria-label="${t(lang, 'Changes to the reminder', 'Mudanças no lembrete')}" tabindex="0">
    <div class="diff-line" data-diff="hunk">@@ -1,3 +1,4 @@</div>
    <div class="diff-line">${t(lang, 'Hello, {{customer}}.', 'Olá, {{cliente}}.')}</div>
    <del class="diff-line" data-diff="del">${t(lang, 'Your invoice is late.', 'Sua cobrança está atrasada.')}</del>
    <ins class="diff-line" data-diff="add">${t(lang, 'Your invoice was due on {{due_date}}.', 'Sua cobrança venceu em {{vencimento}}.')}</ins>
    <ins class="diff-line" data-diff="add">${t(lang, 'Reply to this message if you need help.', 'Responda a esta mensagem se precisar de ajuda.')}</ins>
    <div class="diff-line">${t(lang, 'Thank you, the billing team', 'Obrigado, equipe financeira')}</div>
  </div>
</div>`,
  },
  {
    id: 'divider',
    name: l('Divider', 'Divisor'),
    text: l('A line with a word in the middle separates the two ways to sign in.', 'Uma linha com uma palavra no meio separa as duas formas de entrar.'),
    covers: ['divider'],
    section: 'divider',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-sm w-full">
  <button class="btn btn-block" type="button">${t(lang, 'Continue with email', 'Continuar com e-mail')}</button>
  <div class="divider">${t(lang, 'or', 'ou')}</div>
  <button class="btn btn-primary btn-block" type="button">${t(lang, 'Create account', 'Criar conta')}</button>
  <div class="divider"></div>
  <p class="text-sm text-muted text-center">${t(lang, 'Already a customer?', 'Já é cliente?')} <a href="#c-divider">${t(lang, 'Sign in', 'Entrar')}</a></p>
</div>`,
  },
  {
    id: 'icon',
    name: l('Icons', 'Ícones'),
    text: l('Stroke icons follow the text color and size; alone in a button, the button gets the name.', 'Ícones de traço seguem a cor e o tamanho do texto; sem texto ao lado, o nome vai para o botão.'),
    covers: ['icon'],
    section: 'icons',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-xs">
  <div class="inline-flex items-center gap-2">
    ${icon(checkPath, 'icon icon-sm')}
    <span class="text-sm">${t(lang, 'Invoice paid', 'Cobrança paga')}</span>
  </div>
  <div class="inline-flex items-center gap-2">
    ${icon(usersPath)}
    <span>${t(lang, 'Three customers', 'Três clientes')}</span>
  </div>
  <div class="inline-flex items-center gap-2">
    ${icon(starPath, 'icon icon-lg icon-fill')}
    <span class="text-lg">${t(lang, 'Top customer of the month', 'Melhor cliente do mês')}</span>
  </div>
  <div class="flex items-center gap-2">
    <button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Search', 'Buscar')}">${icons.search}</button>
    <button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Notifications', 'Notificações')}">${icons.bell}</button>
    <button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Download', 'Baixar')}">${icons.download}</button>
  </div>
</div>`,
  },
  {
    id: 'quote',
    name: l('Highlighted quote', 'Citação de destaque'),
    text: l('A testimonial with the author credited by name and company.', 'Um depoimento que cita o autor pelo nome e pela empresa.'),
    covers: ['quote'],
    section: 'quote',
    layout: 'block',
    html: (lang) => `
<figure class="quote max-w-2xl">
  <blockquote>${t(lang, '"Late payments dropped by half in the second month. The message did the work I used to do calling each customer."', '"A inadimplência caiu pela metade no segundo mês. A mensagem fez o trabalho que eu fazia ligando para cada cliente."')}</blockquote>
  <figcaption class="person"><span class="avatar" aria-hidden="true">MA</span><span><span class="person-name block">Marina Alves</span><span class="person-meta block">${t(lang, 'Studio Lume, Curitiba', 'Estúdio Lume, Curitiba')}</span></span></figcaption>
</figure>`,
  },
  {
    id: 'accordion',
    name: l('Accordion', 'Acordeão'),
    text: l('Questions on native disclosures; a shared name keeps one answer open at a time.', 'Perguntas em disclosures nativos; um mesmo nome mantém uma resposta aberta por vez.'),
    covers: ['accordion'],
    section: 'accordion-exclusive',
    size: 'full',
    layout: 'block',
    states: ['open'],
    // O name tem o idioma no fim: os dois textos ficam no mesmo documento e não podem formar um só grupo.
    html: (lang) => `
<div class="accordion max-w-2xl">
  <details name="cat-accordion-${lang}" open>
    <summary>${t(lang, 'Can I cancel at any time?', 'Posso cancelar a qualquer momento?')}</summary>
    <div class="accordion-body">${t(lang, 'Yes. The plan stays active until the end of the period already paid.', 'Sim. O plano continua ativo até o fim do período já pago.')}</div>
  </details>
  <details name="cat-accordion-${lang}">
    <summary>${t(lang, 'Which payment methods do you accept?', 'Quais formas de pagamento vocês aceitam?')}</summary>
    <div class="accordion-body">${t(lang, 'Credit card and bank transfer, monthly or yearly.', 'Cartão de crédito e transferência bancária, por mês ou por ano.')}</div>
  </details>
  <details name="cat-accordion-${lang}">
    <summary>${t(lang, 'Do I get an invoice?', 'Recebo nota fiscal?')}</summary>
    <div class="accordion-body">${t(lang, 'Yes, by email on the day the payment is confirmed.', 'Sim, por e-mail no dia em que o pagamento for confirmado.')}</div>
  </details>
</div>`,
  },
];

export default entries;
