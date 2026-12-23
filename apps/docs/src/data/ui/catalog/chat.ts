import { l } from '../../i18n';
import { icon, icons, type Lang } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Chat e assistente: conversa, papéis, estados da resposta, campo de escrita, chamadas de ferramenta e fontes. */

const sendIcon = icon('<path d="M12 19V5M6 11l6-6 6 6"/>');
const plusIcon = icon('<path d="M12 5v14M5 12h14"/>');
const stopIcon = icon('<rect x="7" y="7" width="10" height="10" rx="1.5"/>');

const avatar = '<span class="avatar avatar-sm" aria-hidden="true">AC</span>';

/** Campo de escrita funcionando: anexar, dica e enviar. `p` é o id da entrada (os ids ganham o prefixo `cat-`). */
const workingComposer = (lang: Lang, p: string): string => `
<form class="composer" data-composer onsubmit="return false">
  <label class="sr-only" for="cat-${p}-message">${t(lang, 'Message', 'Mensagem')}</label>
  <textarea id="cat-${p}-message" class="composer-input" rows="1" placeholder="${t(lang, 'Ask about invoices, customers or reports', 'Pergunte sobre cobranças, clientes ou relatórios')}"></textarea>
  <div class="composer-toolbar">
    <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="${t(lang, 'Attach a file', 'Anexar arquivo')}">${plusIcon}</button>
    <span class="composer-hint">${t(lang, 'Enter sends, Shift+Enter breaks the line', 'Enter envia, Shift+Enter quebra a linha')}</span>
    <div class="composer-actions">
      <button type="submit" class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
    </div>
  </div>
</form>`;

// Conversa completa: pergunta, resposta com etapa, referências, fontes, ações e campo de escrita.
const chatHtml = (lang: Lang): string => `
<div class="stack max-w-3xl mx-auto" style="--gap: 1.5rem">
  <div role="log" aria-label="${t(lang, 'Conversation with the assistant', 'Conversa com o assistente')}">
    <ol class="chat">
      <li class="message" data-role="user">
        <div class="message-body">
          <span class="sr-only">${t(lang, 'You', 'Você')}</span>
          <div class="message-content"><p>${t(lang, 'How much did we invoice in March, and which customers are late?', 'Quanto faturamos em março e quais clientes estão atrasados?')}</p></div>
        </div>
      </li>
      <li class="message" data-role="assistant">
        ${avatar}
        <div class="message-body">
          <div class="message-meta"><strong>${t(lang, 'Billing assistant', 'Assistente de cobranças')}</strong><time datetime="10:42">10:42</time></div>
          <div class="message-content">
            <details class="tool-call" data-state="done">
              <summary class="tool-call-header">
                <span class="tool-call-name">${t(lang, 'search_invoices', 'buscar_cobrancas')}</span>
                <span class="tool-call-status">${t(lang, 'Done in 1.2 s', 'Concluído em 1,2 s')}</span>
              </summary>
              <div class="tool-call-body">
                <pre tabindex="0" role="group" aria-label="${t(lang, 'Filters sent', 'Filtros enviados')}"><code>{ "month": "2026-03", "status": "all" }</code></pre>
                <p>${t(lang, '148 invoices found.', '148 cobranças encontradas.')}</p>
              </div>
            </details>
            <p>${t(
              lang,
              'You invoiced <strong>$84,320.00</strong> in March, 12% more than in February.<a class="citation" href="#cat-chat-source-1" aria-label="Source 1">1</a> Two customers are late:<a class="citation" href="#cat-chat-source-2" aria-label="Source 2">2</a>',
              'Vocês faturaram <strong>R$ 84.320,00</strong> em março, 12% a mais que em fevereiro.<a class="citation" href="#cat-chat-source-1" aria-label="Fonte 1">1</a> Dois clientes estão atrasados:<a class="citation" href="#cat-chat-source-2" aria-label="Fonte 2">2</a>',
            )}</p>
            <ul>
              <li>${t(lang, 'Padaria Estrela: $1,250.00, 14 days late', 'Padaria Estrela: R$ 1.250,00, 14 dias de atraso')}</li>
              <li>${t(lang, 'Oficina Dois Irmãos: $980.00, 9 days late', 'Oficina Dois Irmãos: R$ 980,00, 9 dias de atraso')}</li>
            </ul>
            <ol class="sources">
              <li><a class="source" id="cat-chat-source-1" href="#cat-chat-source-1"><span class="source-title">${t(lang, 'Revenue report, March 2026', 'Relatório de faturamento, março de 2026')}</span><span class="source-meta">${t(lang, 'Reports · updated today', 'Relatórios · atualizado hoje')}</span></a></li>
              <li><a class="source" id="cat-chat-source-2" href="#cat-chat-source-2"><span class="source-title">${t(lang, 'Receivables by due date', 'Contas a receber por vencimento')}</span><span class="source-meta">${t(lang, 'Billing · 2 customers', 'Cobranças · 2 clientes')}</span></a></li>
            </ol>
          </div>
          <div class="message-actions">
            <button type="button" class="btn btn-ghost btn-xs" data-copy-text="${t(lang, 'You invoiced $84,320.00 in March.', 'Vocês faturaram R$ 84.320,00 em março.')}" data-copied-label="${t(lang, 'Copied', 'Copiado')}">${t(lang, 'Copy', 'Copiar')}</button>
            <button type="button" class="btn btn-ghost btn-xs" aria-pressed="true">${t(lang, 'Useful', 'Útil')}</button>
            <button type="button" class="btn btn-ghost btn-xs" aria-pressed="false">${t(lang, 'Not useful', 'Não ajudou')}</button>
          </div>
        </div>
      </li>
    </ol>
  </div>
  ${workingComposer(lang, 'chat')}
</div>`;

const rolesHtml = (lang: Lang): string => `
<div role="log" aria-label="${t(lang, 'Message roles', 'Papéis das mensagens')}">
  <ol class="chat max-w-2xl">
    <li class="message" data-role="system">
      <div class="message-body"><div class="message-content"><p>${t(lang, 'Conversation started today at 10:41', 'Conversa iniciada hoje às 10:41')}</p></div></div>
    </li>
    <li class="message" data-role="user">
      <div class="message-body">
        <span class="sr-only">${t(lang, 'You', 'Você')}</span>
        <div class="message-content"><p>${t(lang, 'Send a reminder to the customers who are late.', 'Mande um lembrete para os clientes atrasados.')}</p></div>
      </div>
    </li>
    <li class="message" data-role="assistant">
      ${avatar}
      <div class="message-body">
        <div class="message-meta"><strong>${t(lang, 'Billing assistant', 'Assistente de cobranças')}</strong><time datetime="10:42">10:42</time></div>
        <div class="message-content"><p>${t(lang, 'Done. Two reminders are scheduled for tomorrow at 9:00.', 'Feito. Dois lembretes estão agendados para amanhã às 9h.')}</p></div>
      </div>
    </li>
  </ol>
</div>`;

const messageStatesHtml = (lang: Lang): string => `
<div role="log" aria-label="${t(lang, 'Message states', 'Estados da mensagem')}">
  <ol class="chat max-w-2xl">
    <li class="message" data-role="assistant">
      ${avatar}
      <div class="message-body">
        <span class="typing" role="status"><span class="sr-only">${t(lang, 'The assistant is writing', 'O assistente está escrevendo')}</span></span>
      </div>
    </li>
    <li class="message" data-role="assistant" aria-busy="true">
      ${avatar}
      <div class="message-body">
        <span class="sr-only">${t(lang, 'Assistant', 'Assistente')}</span>
        <div class="message-content"><p>${t(lang, 'I am drafting the reminder for the two customers', 'Estou escrevendo o lembrete para os dois clientes')}</p></div>
      </div>
    </li>
    <li class="message" data-role="assistant" data-state="error">
      ${avatar}
      <div class="message-body">
        <span class="sr-only">${t(lang, 'Assistant', 'Assistente')}</span>
        <div class="message-content" role="alert"><p>${t(lang, 'The answer could not be completed. Check the connection and try again.', 'Não foi possível concluir a resposta. Confira a conexão e tente de novo.')}</p></div>
        <div class="message-actions"><button type="button" class="btn btn-xs">${t(lang, 'Try again', 'Tentar de novo')}</button></div>
      </div>
    </li>
  </ol>
</div>`;

const composerHtml = (lang: Lang): string => `
<div class="stack max-w-2xl">
  <form class="composer" data-composer onsubmit="return false">
    <label class="sr-only" for="cat-composer-file-message">${t(lang, 'Message', 'Mensagem')}</label>
    <div class="composer-attachments">
      <span class="chip" data-dismissible>${t(lang, 'march-report.pdf', 'relatorio-marco.pdf')} <button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove march-report.pdf', 'Remover relatorio-marco.pdf')}"></button></span>
    </div>
    <textarea id="cat-composer-file-message" class="composer-input" rows="1" aria-describedby="cat-composer-file-count" placeholder="${t(lang, 'Ask about this report', 'Pergunte sobre este relatório')}"></textarea>
    <div class="composer-toolbar">
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="${t(lang, 'Attach a file', 'Anexar arquivo')}">${plusIcon}</button>
      <span class="composer-hint">${t(lang, 'Enter sends, Shift+Enter breaks the line', 'Enter envia, Shift+Enter quebra a linha')}</span>
      <div class="composer-actions">
        <span id="cat-composer-file-count" class="field-count" data-count-for="cat-composer-file-message" data-max="280"></span>
        <button type="submit" class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
      </div>
    </div>
  </form>
</div>`;

const composerStatesHtml = (lang: Lang): string => `
<div class="stack max-w-2xl">
  <form class="composer" data-composer aria-busy="true" onsubmit="return false">
    <label class="sr-only" for="cat-composer-states-busy">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="cat-composer-states-busy" class="composer-input" rows="1" placeholder="${t(lang, 'Write the next question while the answer arrives', 'Escreva a próxima pergunta enquanto a resposta chega')}"></textarea>
    <div class="composer-toolbar">
      <span class="status status-pulse" data-status="brand" role="status">${t(lang, 'Answering', 'Respondendo')}</span>
      <div class="composer-actions">
        <button type="button" class="btn btn-icon btn-sm" aria-label="${t(lang, 'Stop the answer', 'Parar a resposta')}">${stopIcon}</button>
      </div>
    </div>
  </form>
  <form class="composer" onsubmit="return false">
    <label class="sr-only" for="cat-composer-states-error">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="cat-composer-states-error" class="composer-input" rows="1" aria-invalid="true" aria-describedby="cat-composer-states-error-text">${t(lang, 'Send the report to everyone', 'Mande o relatório para todo mundo')}</textarea>
    <div class="composer-toolbar">
      <span id="cat-composer-states-error-text" class="field-error">${t(lang, 'Say which customers should receive it.', 'Diga quais clientes devem receber.')}</span>
      <div class="composer-actions">
        <button type="submit" class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
      </div>
    </div>
  </form>
  <form class="composer" onsubmit="return false">
    <label class="sr-only" for="cat-composer-states-off">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="cat-composer-states-off" class="composer-input" rows="1" disabled placeholder="${t(lang, 'This conversation is archived', 'Esta conversa está arquivada')}"></textarea>
    <div class="composer-toolbar">
      <div class="composer-actions">
        <button type="submit" class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}" disabled>${sendIcon}</button>
      </div>
    </div>
  </form>
</div>`;

const toolCallsHtml = (lang: Lang): string => `
<div class="stack max-w-2xl" style="--gap: .5rem">
  <div class="tool-call">
    <div class="tool-call-header">
      <span class="tool-call-name">${t(lang, 'read_file', 'ler_arquivo')}</span>
      <span class="tool-call-status">${t(lang, 'Queued', 'Na fila')}</span>
    </div>
  </div>
  <details class="tool-call" data-state="running" open>
    <summary class="tool-call-header">
      <span class="tool-call-name">${t(lang, 'list_overdue_customers', 'listar_clientes_atrasados')}</span>
      <span class="tool-call-status">${t(lang, 'Running', 'Executando')}</span>
    </summary>
    <div class="tool-call-body"><p>${t(lang, 'Checking due dates up to March 31.', 'Conferindo vencimentos até 31 de março.')}</p></div>
  </details>
  <details class="tool-call" data-state="done">
    <summary class="tool-call-header">
      <span class="tool-call-name">${t(lang, 'search_invoices', 'buscar_cobrancas')}</span>
      <span class="tool-call-status">${t(lang, 'Done in 1.2 s', 'Concluído em 1,2 s')}</span>
    </summary>
    <div class="tool-call-body">
      <pre tabindex="0" role="group" aria-label="${t(lang, 'Filters sent', 'Filtros enviados')}"><code>{ "month": "2026-03", "status": "all" }</code></pre>
      <p>${t(lang, '148 invoices found.', '148 cobranças encontradas.')}</p>
    </div>
  </details>
  <details class="tool-call" data-state="error">
    <summary class="tool-call-header">
      <span class="tool-call-name">${t(lang, 'export_report', 'exportar_relatorio')}</span>
      <span class="tool-call-status">${t(lang, 'Failed', 'Falhou')}</span>
    </summary>
    <div class="tool-call-body"><p>${t(lang, 'The export service did not answer in 30 seconds.', 'O serviço de exportação não respondeu em 30 segundos.')}</p></div>
  </details>
</div>`;

const typingHtml = (lang: Lang): string =>
  `<span class="typing" role="status"><span class="sr-only">${t(lang, 'The assistant is writing', 'O assistente está escrevendo')}</span></span>`;

// Citações apontam para os ids das fontes na mesma tile (o prefixo garante ids únicos no catálogo).
const citationsHtml = (lang: Lang): string => `
<div class="message max-w-2xl" data-role="assistant">
  <div class="message-body">
    <span class="sr-only">${t(lang, 'Assistant', 'Assistente')}</span>
    <div class="message-content">
      <p>${t(
        lang,
        'Revenue grew 12% from February to March<a class="citation" href="#cat-citations-sources-ref-1" aria-label="Source 1">1</a> and late payments fell to two customers.<a class="citation" href="#cat-citations-sources-ref-2" aria-label="Source 2">2</a>',
        'O faturamento cresceu 12% de fevereiro para março<a class="citation" href="#cat-citations-sources-ref-1" aria-label="Fonte 1">1</a> e os atrasos caíram para dois clientes.<a class="citation" href="#cat-citations-sources-ref-2" aria-label="Fonte 2">2</a>',
      )}</p>
      <ol class="sources">
        <li><a class="source" id="cat-citations-sources-ref-1" href="#cat-citations-sources-ref-1"><span class="source-title">${t(lang, 'Revenue report, March 2026', 'Relatório de faturamento, março de 2026')}</span><span class="source-meta">${t(lang, 'Reports · updated today', 'Relatórios · atualizado hoje')}</span></a></li>
        <li><a class="source" id="cat-citations-sources-ref-2" href="#cat-citations-sources-ref-2"><span class="source-title">${t(lang, 'Receivables by due date and customer, first quarter', 'Contas a receber por vencimento e cliente, primeiro trimestre')}</span><span class="source-meta">${t(lang, 'Billing · 2 customers', 'Cobranças · 2 clientes')}</span></a></li>
        <li><a class="source" id="cat-citations-sources-ref-3" href="#cat-citations-sources-ref-3"><span class="source-title">${t(lang, 'Reminder policy', 'Política de lembretes')}</span><span class="source-meta">${t(lang, 'Settings', 'Configurações')}</span></a></li>
      </ol>
    </div>
  </div>
</div>`;

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'chat',
    name: l('Conversation', 'Conversa'),
    text: l('A short exchange with an answer that used a tool, cites its sources, can be copied and rated, and a composer below it.', 'Uma troca curta. A resposta usou uma ferramenta, cita as fontes e pode ser copiada e avaliada. Abaixo, o campo de escrita.'),
    covers: ['chat', 'composer', 'tool-call', 'citation', 'sources'],
    section: 'overview',
    size: 'full',
    layout: 'block',
    html: chatHtml,
  },
  {
    id: 'message-roles',
    name: l('Message roles', 'Papéis das mensagens'),
    text: l('User on the right, assistant full width, and a centered system notice.', 'Mensagem do usuário à direita, do assistente em largura total e aviso do sistema centralizado.'),
    covers: ['chat'],
    section: 'messages',
    size: 'wide',
    layout: 'block',
    html: rolesHtml,
  },
  {
    id: 'message-states',
    name: l('Waiting, streaming and error', 'Espera, resposta chegando e erro'),
    text: l('Typing before the first word, a caret while the text arrives, and a failed answer with a retry.', 'Indicador de digitação antes da primeira palavra, cursor enquanto o texto chega e uma resposta com falha, com botão para tentar de novo.'),
    covers: ['chat', 'typing'],
    section: 'states',
    states: ['aria-busy="true"', 'data-state="error"'],
    size: 'wide',
    layout: 'block',
    html: messageStatesHtml,
  },
  {
    id: 'composer',
    name: l('Composer', 'Campo de escrita'),
    text: l('A message box that grows with the text, with a shortcut hint and icon buttons to attach and send.', 'Uma caixa de mensagem que cresce com o texto, com a dica de atalho e botões de ícone para anexar e enviar.'),
    covers: ['composer'],
    section: 'composer',
    layout: 'block',
    html: (lang) => workingComposer(lang, 'composer'),
  },
  {
    id: 'composer-states',
    name: l('Composer states', 'Estados do campo de escrita'),
    text: l('While an answer arrives the send button becomes stop, an invalid message explains the problem, and an archived box is disabled.', 'Enquanto a resposta chega, o botão de enviar vira o de parar. Uma mensagem inválida explica o problema, e uma caixa arquivada fica desativada.'),
    covers: ['composer'],
    section: 'composer',
    states: ['aria-busy="true"', 'aria-invalid="true"', 'disabled'],
    size: 'wide',
    layout: 'block',
    html: composerStatesHtml,
  },
  {
    id: 'tool-call',
    name: l('Tool call', 'Chamada de ferramenta'),
    text: l('Each step of the assistant with its state: queued, running, done or failed, and the details open on demand.', 'Cada etapa do assistente com seu estado (na fila, em execução, concluída ou com falha), e os detalhes abrem sob demanda.'),
    covers: ['tool-call'],
    section: 'tool-calls',
    states: ['data-state="running"', 'data-state="done"', 'data-state="error"'],
    layout: 'block',
    html: toolCallsHtml,
  },
  {
    id: 'typing',
    name: l('Typing indicator', 'Indicador de escrita'),
    text: l('Three dots that rise in turn while the assistant has not started the answer yet.', 'Três pontos que sobem em sequência enquanto o assistente ainda não começou a resposta.'),
    covers: ['typing'],
    section: 'states',
    html: typingHtml,
  },
  {
    id: 'citations-sources',
    name: l('Citations and sources', 'Referências e fontes'),
    text: l('Numbered citations in the text link to the sources listed under the answer.', 'Referências numeradas no texto levam às fontes listadas embaixo da resposta.'),
    size: 'full',
    covers: ['citation', 'sources'],
    section: 'sources',
    layout: 'block',
    html: citationsHtml,
  },
];

export default entries;
