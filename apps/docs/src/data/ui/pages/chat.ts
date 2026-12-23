import { l } from '../../i18n';
import { icon, type Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Conversa com assistente: mensagens, campo de escrita, chamadas de ferramenta, fontes e os estados de cada um. */

const t = (lang: Lang, en: string, pt: string): string => (lang === 'en' ? en : pt);

const sendIcon = icon('<path d="M12 19V5M6 11l6-6 6 6"/>');
const plusIcon = icon('<path d="M12 5v14M5 12h14"/>');
const stopIcon = icon('<rect x="7" y="7" width="10" height="10" rx="1.5"/>');

const avatar = '<span class="avatar avatar-sm" aria-hidden="true">CB</span>';

const overview = (lang: Lang): string => `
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
          <div class="message-meta"><strong>${t(lang, 'Contaboa assistant', 'Assistente Contaboa')}</strong><time datetime="10:42">10:42</time></div>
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
              'You invoiced <strong>$84,320.00</strong> in March, 12% more than in February.<a class="citation" href="#source-1" aria-label="Source 1">1</a> Two customers are late:<a class="citation" href="#source-2" aria-label="Source 2">2</a>',
              'Vocês faturaram <strong>R$ 84.320,00</strong> em março, 12% a mais que em fevereiro.<a class="citation" href="#source-1" aria-label="Fonte 1">1</a> Dois clientes estão atrasados:<a class="citation" href="#source-2" aria-label="Fonte 2">2</a>',
            )}</p>
            <ul>
              <li>${t(lang, 'Padaria Estrela: $1,250.00, 14 days late', 'Padaria Estrela: R$ 1.250,00, 14 dias de atraso')}</li>
              <li>${t(lang, 'Oficina Dois Irmãos: $980.00, 9 days late', 'Oficina Dois Irmãos: R$ 980,00, 9 dias de atraso')}</li>
            </ul>
            <ol class="sources">
              <li><a class="source" id="source-1" href="#source-1"><span class="source-title">${t(lang, 'Revenue report, March 2026', 'Relatório de faturamento, março de 2026')}</span><span class="source-meta">${t(lang, 'Reports · updated today', 'Relatórios · atualizado hoje')}</span></a></li>
              <li><a class="source" id="source-2" href="#source-2"><span class="source-title">${t(lang, 'Receivables by due date', 'Contas a receber por vencimento')}</span><span class="source-meta">${t(lang, 'Billing · 2 customers', 'Cobranças · 2 clientes')}</span></a></li>
            </ol>
          </div>
          <div class="message-actions">
            <button type="button" class="btn btn-ghost btn-xs" data-copy-text="${t(lang, 'You invoiced $84,320.00 in March.', 'Vocês faturaram R$ 84.320,00 em março.')}">${t(lang, 'Copy', 'Copiar')}</button>
            <button type="button" class="btn btn-ghost btn-xs" aria-pressed="true">${t(lang, 'Useful', 'Útil')}</button>
            <button type="button" class="btn btn-ghost btn-xs" aria-pressed="false">${t(lang, 'Not useful', 'Não ajudou')}</button>
          </div>
        </div>
      </li>
    </ol>
  </div>
  <form class="composer" data-composer onsubmit="return false">
    <label class="sr-only" for="overview-message">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="overview-message" class="composer-input" rows="1" placeholder="${t(lang, 'Ask about invoices, customers or reports', 'Pergunte sobre cobranças, clientes ou relatórios')}"></textarea>
    <div class="composer-toolbar">
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="${t(lang, 'Attach a file', 'Anexar arquivo')}">${plusIcon}</button>
      <span class="composer-hint">${t(lang, 'Enter sends, Shift+Enter breaks the line', 'Enter envia, Shift+Enter quebra a linha')}</span>
      <div class="composer-actions">
        <button class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
      </div>
    </div>
  </form>
</div>`;

const roles = (lang: Lang): string => `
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
        <div class="message-meta"><strong>${t(lang, 'Contaboa assistant', 'Assistente Contaboa')}</strong><time datetime="10:42">10:42</time></div>
        <div class="message-content"><p>${t(lang, 'Done. Two reminders are scheduled for tomorrow at 9:00.', 'Feito. Dois lembretes estão agendados para amanhã às 9h.')}</p></div>
      </div>
    </li>
  </ol>
</div>`;

const states = (lang: Lang): string => `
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

const toolCalls = (lang: Lang): string => `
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

const sources = (lang: Lang): string => `
<div class="message max-w-2xl" data-role="assistant">
  <div class="message-body">
  <span class="sr-only">${t(lang, 'Assistant', 'Assistente')}</span>
  <div class="message-content">
  <p>${t(
    lang,
    'Revenue grew 12% from February to March<a class="citation" href="#ref-1" aria-label="Source 1">1</a> and late payments fell to two customers.<a class="citation" href="#ref-2" aria-label="Source 2">2</a>',
    'O faturamento cresceu 12% de fevereiro para março<a class="citation" href="#ref-1" aria-label="Fonte 1">1</a> e os atrasos caíram para dois clientes.<a class="citation" href="#ref-2" aria-label="Fonte 2">2</a>',
  )}</p>
  <ol class="sources">
    <li><a class="source" id="ref-1" href="#ref-1"><span class="source-title">${t(lang, 'Revenue report, March 2026', 'Relatório de faturamento, março de 2026')}</span><span class="source-meta">${t(lang, 'Reports · updated today', 'Relatórios · atualizado hoje')}</span></a></li>
    <li><a class="source" id="ref-2" href="#ref-2"><span class="source-title">${t(lang, 'Receivables by due date and customer, first quarter', 'Contas a receber por vencimento e cliente, primeiro trimestre')}</span><span class="source-meta">${t(lang, 'Billing · 2 customers', 'Cobranças · 2 clientes')}</span></a></li>
    <li><a class="source" id="ref-3" href="#ref-3"><span class="source-title">${t(lang, 'Reminder policy', 'Política de lembretes')}</span><span class="source-meta">${t(lang, 'Settings', 'Configurações')}</span></a></li>
  </ol>
  </div>
  </div>
</div>`;

const composer = (lang: Lang): string => `
<div class="stack max-w-2xl">
  <form class="composer" data-composer onsubmit="return false">
    <label class="sr-only" for="composer-message">${t(lang, 'Message', 'Mensagem')}</label>
    <div class="composer-attachments">
      <span class="chip" data-dismissible>${t(lang, 'march-report.pdf', 'relatorio-marco.pdf')} <button type="button" class="chip-remove" data-dismiss aria-label="${t(lang, 'Remove march-report.pdf', 'Remover relatorio-marco.pdf')}"></button></span>
    </div>
    <textarea id="composer-message" class="composer-input" rows="1" aria-describedby="composer-count" placeholder="${t(lang, 'Ask about this report', 'Pergunte sobre este relatório')}"></textarea>
    <div class="composer-toolbar">
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="${t(lang, 'Attach a file', 'Anexar arquivo')}">${plusIcon}</button>
      <span class="composer-hint">${t(lang, 'Enter sends, Shift+Enter breaks the line', 'Enter envia, Shift+Enter quebra a linha')}</span>
      <div class="composer-actions">
        <span id="composer-count" class="field-count" data-count-for="composer-message" data-max="280"></span>
        <button class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
      </div>
    </div>
  </form>
  <form class="composer" data-composer aria-busy="true" onsubmit="return false">
    <label class="sr-only" for="composer-busy">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="composer-busy" class="composer-input" rows="1" placeholder="${t(lang, 'Write the next question while the answer arrives', 'Escreva a próxima pergunta enquanto a resposta chega')}"></textarea>
    <div class="composer-toolbar">
      <span class="status status-pulse" data-status="brand" role="status">${t(lang, 'Answering', 'Respondendo')}</span>
      <div class="composer-actions">
        <button type="button" class="btn btn-icon btn-sm" aria-label="${t(lang, 'Stop the answer', 'Parar a resposta')}">${stopIcon}</button>
      </div>
    </div>
  </form>
  <form class="composer" onsubmit="return false">
    <label class="sr-only" for="composer-error">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="composer-error" class="composer-input" rows="1" aria-invalid="true" aria-describedby="composer-error-text">${t(lang, 'Send the report to everyone', 'Mande o relatório para todo mundo')}</textarea>
    <div class="composer-toolbar">
      <span id="composer-error-text" class="field-error">${t(lang, 'Say which customers should receive it.', 'Diga quais clientes devem receber.')}</span>
      <div class="composer-actions">
        <button class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}">${sendIcon}</button>
      </div>
    </div>
  </form>
  <form class="composer" onsubmit="return false">
    <label class="sr-only" for="composer-off">${t(lang, 'Message', 'Mensagem')}</label>
    <textarea id="composer-off" class="composer-input" rows="1" disabled placeholder="${t(lang, 'This conversation is archived', 'Esta conversa está arquivada')}"></textarea>
    <div class="composer-toolbar">
      <div class="composer-actions">
        <button class="btn btn-primary btn-icon btn-sm" aria-label="${t(lang, 'Send', 'Enviar')}" disabled>${sendIcon}</button>
      </div>
    </div>
  </form>
</div>`;

const bubbles = (lang: Lang): string => `
<div role="log" aria-label="${t(lang, 'Support chat', 'Conversa com o suporte')}">
  <ol class="chat chat-bubbles chat-compact max-w-md">
    <li class="message" data-role="assistant">
      <span class="avatar avatar-sm" aria-hidden="true">S</span>
      <div class="message-body">
        <span class="sr-only">${t(lang, 'Support', 'Suporte')}</span>
        <div class="message-content"><p>${t(lang, 'Hi! How can I help with your order?', 'Oi! Como posso ajudar com o seu pedido?')}</p></div>
      </div>
    </li>
    <li class="message" data-role="user">
      <div class="message-body">
        <span class="sr-only">${t(lang, 'You', 'Você')}</span>
        <div class="message-content"><p>${t(lang, 'It was due yesterday and has not arrived.', 'Era para chegar ontem e ainda não chegou.')}</p></div>
      </div>
    </li>
    <li class="message" data-role="assistant">
      <span class="avatar avatar-sm" aria-hidden="true">S</span>
      <div class="message-body">
        <span class="sr-only">${t(lang, 'Support', 'Suporte')}</span>
        <div class="message-content"><p>${t(lang, 'I found it: the carrier will deliver tomorrow morning.', 'Achei: a transportadora entrega amanhã de manhã.')}</p></div>
      </div>
    </li>
  </ol>
</div>`;

const page: UiDocPage = {
  slug: 'chat',
  group: 'components',
  order: 10,
  title: l('Chat and assistant', 'Conversa e assistente'),
  description: l(
    'Messages, composer, tool calls, typing indicator, citations and sources for screens where a person talks to an assistant.',
    'Mensagens, campo de escrita, chamadas de ferramenta, indicador de escrita, referências e fontes para telas em que uma pessoa conversa com um assistente.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('A conversation', 'Uma conversa'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A screen where a person talks to an assistant is made of a few parts that repeat: the list of messages (\`.chat\` and \`.message\`), the steps the assistant took (\`.tool-call\`), where an answer came from (\`.citation\` and \`.sources\`) and the box to write in (\`.composer\`). They are plain HTML: a list, \`<details>\`, links and a \`<form>\`.

            Everything that changes while the conversation runs is an attribute, not a class: who wrote (\`data-role\`), an answer still arriving (\`aria-busy="true"\`), a step running or done (\`data-state\`). Change the attribute and the look follows.
            `,
            `
            Uma tela em que uma pessoa conversa com um assistente é feita de poucas partes que se repetem: a lista de mensagens (\`.chat\` e \`.message\`), as etapas que o assistente executou (\`.tool-call\`), de onde veio uma resposta (\`.citation\` e \`.sources\`) e a caixa de escrita (\`.composer\`). São HTML comum: uma lista, \`<details>\`, links e um \`<form>\`.

            Tudo que muda enquanto a conversa acontece é atributo, não classe: quem escreveu (\`data-role\`), uma resposta ainda chegando (\`aria-busy="true"\`), uma etapa executando ou concluída (\`data-state\`). Troque o atributo e a aparência acompanha.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(overview('en'), overview('pt')) },
      ],
    },
    {
      id: 'messages',
      title: l('Messages and roles', 'Mensagens e papéis'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.chat\` is the list (an \`<ol>\` inside a \`<div role="log">\` with an \`aria-label\`) and each item is a \`.message\`. \`data-role\` says who wrote it:

            | \`data-role\` | Look |
            | --- | --- |
            | \`user\` | On the right, in a bubble, at most 36rem wide. |
            | \`assistant\` | Full width, no bubble, so long answers, lists and code have room. |
            | \`system\` | Centered small text, for a date or a notice. |

            Inside a message, \`.message-body\` stacks an optional \`.message-meta\` (name and time), the \`.message-content\` and optional \`.message-actions\`. An avatar goes before the body. Say who wrote each message in text, visible or \`sr-only\`: the side and the bubble are only visual.

            \`--gap\` on \`.chat\` changes the space between messages.
            `,
            `
            \`.chat\` é a lista (um \`<ol>\` dentro de um \`<div role="log">\` com \`aria-label\`) e cada item é uma \`.message\`. \`data-role\` diz quem escreveu:

            | \`data-role\` | Aparência |
            | --- | --- |
            | \`user\` | À direita, num balão, com no máximo 36rem de largura. |
            | \`assistant\` | Largura inteira, sem balão, para respostas longas, listas e código terem espaço. |
            | \`system\` | Texto pequeno centrado, para uma data ou um aviso. |

            Dentro da mensagem, \`.message-body\` empilha um \`.message-meta\` opcional (nome e hora), o \`.message-content\` e um \`.message-actions\` opcional. O avatar vem antes do corpo. Diga em texto quem escreveu cada mensagem, visível ou \`sr-only\`: o lado e o balão são só visuais.

            \`--gap\` no \`.chat\` muda o espaço entre as mensagens.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(roles('en'), roles('pt')) },
      ],
    },
    {
      id: 'states',
      title: l('Waiting, streaming and error', 'Esperando, chegando e erro'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            An answer goes through three moments, each with its own mark:

            - **Before the first word**: \`.typing\`, three dots that rise in turn. Give it \`role="status"\` and an \`sr-only\` sentence.
            - **While the text arrives**: \`aria-busy="true"\` on the \`.message\` draws a caret at the end of the last block. Remove the attribute when the answer ends, so a screen reader reads the whole text once.
            - **When it fails**: \`data-state="error"\` gives the content the danger tone. Put \`role="alert"\` on the content and a retry button in \`.message-actions\`.

            A feedback button that was chosen keeps \`aria-pressed="true"\` and stays highlighted. Under \`prefers-reduced-motion\` the dots and the caret stay still.
            `,
            `
            Uma resposta passa por três momentos, cada um com a sua marca:

            - **Antes da primeira palavra**: \`.typing\`, três pontos que sobem em sequência. Dê \`role="status"\` e uma frase \`sr-only\`.
            - **Enquanto o texto chega**: \`aria-busy="true"\` na \`.message\` desenha um cursor no fim do último bloco. Tire o atributo quando a resposta terminar, para o leitor de tela ler o texto inteiro uma vez.
            - **Quando falha**: \`data-state="error"\` dá ao conteúdo o tom de erro. Coloque \`role="alert"\` no conteúdo e um botão de tentar de novo em \`.message-actions\`.

            Um botão de avaliação escolhido mantém \`aria-pressed="true"\` e fica em destaque. Com \`prefers-reduced-motion\` os pontos e o cursor ficam parados.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(states('en'), states('pt')) },
      ],
    },
    {
      id: 'tool-calls',
      title: l('Tool calls', 'Chamadas de ferramenta'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.tool-call\` shows one step the assistant took: a search, a query, a file it read. On a \`<details>\` the header is the \`<summary class="tool-call-header">\` and the row opens to show the input and the result in \`.tool-call-body\`; on a \`<div>\` it is a fixed line.

            | \`data-state\` | Mark | Use |
            | --- | --- | --- |
            | none | Neutral dot | Waiting to start. |
            | \`running\` | Spinning ring | In progress. |
            | \`done\` | Check | Finished. |
            | \`error\` | Cross, danger border | Failed. |

            The mark is only drawn, so write the state in \`.tool-call-status\` as well. A long name is cut with an ellipsis and never pushes the status out of the row.
            `,
            `
            \`.tool-call\` mostra uma etapa que o assistente executou: uma busca, uma consulta, um arquivo que ele leu. Num \`<details>\` o cabeçalho é o \`<summary class="tool-call-header">\` e a linha abre para mostrar a entrada e o resultado em \`.tool-call-body\`; num \`<div>\` é uma linha fixa.

            | \`data-state\` | Sinal | Uso |
            | --- | --- | --- |
            | nenhum | Ponto neutro | Esperando começar. |
            | \`running\` | Anel girando | Em andamento. |
            | \`done\` | Visto | Concluída. |
            | \`error\` | Xis, borda de perigo | Falhou. |

            O sinal é só desenho, então escreva o estado também em \`.tool-call-status\`. Um nome longo é cortado com reticências e nunca empurra o estado para fora da linha.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(toolCalls('en'), toolCalls('pt')) },
      ],
    },
    {
      id: 'sources',
      title: l('Citations and sources', 'Referências e fontes'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.citation\` is a small numbered link right after a statement. \`.sources\` is the list it points to: an \`<ol>\` of \`.source\` links with a \`.source-title\` and a \`.source-meta\`. The number of each source comes from its position in the list, so keep the list in the order of the citations.

            Point the \`href\` of the citation to the \`id\` of the source: the source that becomes the target gets a highlighted border. Give each citation an \`aria-label\` ("Source 2"), because a lone number says little.
            `,
            `
            \`.citation\` é um link pequeno e numerado logo depois de uma afirmação. \`.sources\` é a lista para onde ele aponta: um \`<ol>\` de links \`.source\` com um \`.source-title\` e um \`.source-meta\`. O número de cada fonte vem da posição na lista, então mantenha a lista na ordem das referências.

            Aponte o \`href\` da referência para o \`id\` da fonte: a fonte que vira o alvo ganha a borda em destaque. Dê a cada referência um \`aria-label\` ("Fonte 2"), porque um número sozinho diz pouco.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(sources('en'), sources('pt')) },
      ],
    },
    {
      id: 'composer',
      title: l('Composer', 'Campo de escrita'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.composer\` is the box people write in: a \`<form>\` with a \`<textarea class="composer-input" rows="1">\`, an optional \`.composer-attachments\` row and a \`.composer-toolbar\`. The buttons on the right go in \`.composer-actions\` and the shortcut text in \`.composer-hint\`.

            The textarea grows with the text up to \`--composer-max\` (12rem by default) and scrolls after that. The focus ring is drawn on the whole box. The states come from the textarea: \`aria-invalid="true"\` turns the border to danger and \`disabled\` dims the box.

            The form works without JavaScript: the send button submits it. With \`data-composer\`, \`ui.js\` adds the keyboard:

            | Key | What happens |
            | --- | --- |
            | Enter | Submits the form. An empty message is not sent. |
            | Shift+Enter | Breaks the line. |
            | Enter on a touch screen | Breaks the line; the send button sends. |
            | Enter with \`aria-busy="true"\` on the form | Nothing is sent while an answer is generated. |

            The examples show the box with an attachment and a character counter, while an answer is generated, with an error and disabled.
            `,
            `
            \`.composer\` é a caixa em que a pessoa escreve: um \`<form>\` com um \`<textarea class="composer-input" rows="1">\`, uma linha opcional \`.composer-attachments\` e uma \`.composer-toolbar\`. Os botões da direita vão em \`.composer-actions\` e o texto do atalho em \`.composer-hint\`.

            O textarea cresce com o texto até \`--composer-max\` (12rem por padrão) e rola depois disso. O anel de foco é desenhado na caixa inteira. Os estados vêm do textarea: \`aria-invalid="true"\` deixa a borda na cor de perigo e \`disabled\` esmaece a caixa.

            O formulário funciona sem JavaScript: o botão de enviar o envia. Com \`data-composer\`, o \`ui.js\` acrescenta o teclado:

            | Tecla | O que acontece |
            | --- | --- |
            | Enter | Envia o formulário. Mensagem vazia não é enviada. |
            | Shift+Enter | Quebra a linha. |
            | Enter em tela de toque | Quebra a linha; o botão de enviar envia. |
            | Enter com \`aria-busy="true"\` no formulário | Nada é enviado enquanto uma resposta é gerada. |

            Os exemplos mostram a caixa com um anexo e um contador de caracteres, enquanto uma resposta é gerada, com erro e desativada.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(composer('en'), composer('pt')) },
        {
          kind: 'code',
          lang: 'js',
          title: l('Sending and streaming', 'Enviar e receber'),
          code: `const form = document.querySelector('[data-composer]');
const log = document.querySelector('.chat');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = form.querySelector('.composer-input');
  const answer = addMessage(log, 'assistant'); // your function: appends a <li class="message">
  answer.setAttribute('aria-busy', 'true');
  form.setAttribute('aria-busy', 'true');
  try {
    for await (const chunk of ask(input.value)) answer.querySelector('p').append(chunk);
  } catch {
    answer.dataset.state = 'error';
  } finally {
    answer.removeAttribute('aria-busy');
    form.removeAttribute('aria-busy');
  }
});`,
        },
      ],
    },
    {
      id: 'bubbles',
      title: l('Bubbles on both sides', 'Balões dos dois lados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`chat-bubbles` gives the assistant a bubble too, which suits short exchanges between people or a support widget. `chat-compact` reduces the space and the text size for a side panel. For long answers with lists, code and sources, keep the default: the assistant without a bubble.',
            '`chat-bubbles` dá balão também ao assistente, o que combina com trocas curtas entre pessoas ou com um widget de suporte. `chat-compact` reduz o espaço e o tamanho do texto para um painel lateral. Para respostas longas com listas, código e fontes, mantenha o padrão: o assistente sem balão.',
          ),
        },
        { kind: 'example', layout: 'block', html: l(bubbles('en'), bubbles('pt')) },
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
            - The list of messages is an \`<ol class="chat">\` inside a \`<div role="log" aria-label="…">\`. The role goes on the wrapper: on the \`<ol>\` it would replace the list role. New messages are appended at the end; the focus stays where it was.
            - Say who wrote each message in text. Side, bubble and color are not enough.
            - One state at a time per answer: \`.typing\` before the first word, \`aria-busy="true"\` while it arrives, nothing when it is done, \`data-state="error"\` when it fails.
            - Every tool call that started ends in \`done\` or \`error\`, with the state written in \`.tool-call-status\`.
            - A citation always points to a source listed on the same page, and the list follows the order of the citations.
            - The composer has one primary button. While an answer is generated, it becomes a stop button and the form takes \`aria-busy="true"\`.
            - The textarea has a label (it can be \`sr-only\`), and the shortcut is written in \`.composer-hint\`.
            - Keep the conversation readable: limit its width (\`max-w-3xl\` on the wrapper) and leave the composer visible at the bottom.
            `,
            `
            - A lista de mensagens é um \`<ol class="chat">\` dentro de um \`<div role="log" aria-label="…">\`. O papel fica no elemento externo: no \`<ol>\` ele substituiria o papel de lista. Mensagens novas entram no fim; o foco fica onde estava.
            - Diga em texto quem escreveu cada mensagem. Lado, balão e cor não bastam.
            - Um estado por vez em cada resposta: \`.typing\` antes da primeira palavra, \`aria-busy="true"\` enquanto chega, nada quando termina, \`data-state="error"\` quando falha.
            - Toda chamada de ferramenta que começou termina em \`done\` ou \`error\`, com o estado escrito em \`.tool-call-status\`.
            - Uma referência sempre aponta para uma fonte listada na mesma página, e a lista segue a ordem das referências.
            - O campo de escrita tem um botão primário. Enquanto uma resposta é gerada, ele vira um botão de parar e o formulário ganha \`aria-busy="true"\`.
            - O textarea tem rótulo (pode ser \`sr-only\`), e o atalho fica escrito em \`.composer-hint\`.
            - Mantenha a conversa legível: limite a largura (\`max-w-3xl\` no elemento que a envolve) e deixe o campo de escrita visível embaixo.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
