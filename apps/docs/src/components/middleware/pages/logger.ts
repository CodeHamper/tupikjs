import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const LOGGER_CODE = `import { logger } from '@tupik/middleware';

app.use(logger({ sink: (line) => console.info(line), includeHeaders: false }));

// {"level":"info","method":"GET","path":"/api/health","status":200,"durationMs":0.21,"ua":"curl/8.5.0"}
// «a throwing handler is logged and the error is re-thrown|um handler que lança é logado e o erro é relançado»:
// {"level":"error","method":"GET","path":"/e","status":500,"durationMs":0.11,"error":"db down"}`;

export const logger: MiddlewareDoc = {
  lead: l(
    'Emit one structured JSON line per request with method, path, status and duration, without changing the response.',
    'Emita uma linha JSON estruturada por requisição com método, caminho, status e duração, sem alterar a resposta.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        '<code>logger(options?: LoggerOptions): MiddlewareHandler</code>. Emits one JSON line per request, <code>{ level: \'info\', method, path, status, durationMs, ua? }</code>, through <code>sink ?? console.log</code>, after the pipeline settles. It never alters the response and never throws on its own (a failing sink is ignored). <code>includeHeaders: true</code> adds request headers with <code>authorization</code>, <code>cookie</code>, <code>x-csrf-token</code>, <code>x-api-key</code>, <code>x-auth-token</code> and similar ones redacted (plus your <code>redact</code> list) and <code>cf-connecting-ip</code>/<code>x-forwarded-for</code>/<code>x-real-ip</code> masked (<code>maskIp: false</code> keeps them). A thrown error logs its message by default; <code>errorDetail: \'name\'</code> logs only the class and <code>\'stack\'</code> adds the stack (outside production).',
        '<code>logger(options?: LoggerOptions): MiddlewareHandler</code>. Emite uma linha JSON por requisição, <code>{ level: \'info\', method, path, status, durationMs, ua? }</code>, via <code>sink ?? console.log</code>, depois que o pipeline termina. Nunca altera a resposta e nunca lança por conta própria (um sink com falha é ignorado). <code>includeHeaders: true</code> adiciona os headers da requisição com <code>authorization</code>, <code>cookie</code>, <code>x-csrf-token</code>, <code>x-api-key</code>, <code>x-auth-token</code> e similares ocultados (mais a sua lista <code>redact</code>) e <code>cf-connecting-ip</code>/<code>x-forwarded-for</code>/<code>x-real-ip</code> mascarados (<code>maskIp: false</code> os mantém). Um erro lançado registra a mensagem por padrão; <code>errorDetail: \'name\'</code> registra só a classe e <code>\'stack\'</code> inclui a stack (fora de produção).',
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it with <code>app.use(logger())</code> before routes so it wraps every matched request, including ones that later fail. Use <code>sink</code> to forward the line to your platform logger instead of <code>console.log</code>.',
        'Registre com <code>app.use(logger())</code> antes das rotas para envolver toda requisição casada, inclusive as que falham depois. Use <code>sink</code> para encaminhar a linha ao logger da sua plataforma em vez de <code>console.log</code>.',
      ),
    ),
    section(TITLES.example, code(LOGGER_CODE, 'logger.ts')),
    section(
      TITLES.api,
      table(
        l('logger options', 'opções do logger'),
        [l('Type', 'Tipo'), l('Shape', 'Formato')],
        [
          [c('LoggerOptions'), c("{ sink?: (line: string) => void; includeHeaders?: boolean; redact?: readonly string[]; maskIp?: boolean; errorDetail?: 'name' | 'message' | 'stack' }")],
          [c('LogEntry'), c("{ level: 'info' | 'error'; method; path; status; durationMs; ua?; error?; stack?; headers? }")],
        ],
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('When the handler throws, logger logs <code>level: \'error\'</code> with <code>status: 500</code> before onError runs, then re-throws so the app\'s error handling still answers.', 'Quando o handler lança, o logger loga <code>level: \'error\'</code> com <code>status: 500</code> antes do onError rodar, e então relança para que o tratamento de erro do app responda.'),
        l('The status in the error line is always 500, even if an <code>onError</code> hook later responds with another code.', 'O status na linha de erro é sempre 500, mesmo que um hook <code>onError</code> responda outro código depois.'),
        l('It logs metadata only: request and response bodies are never captured, and headers stay out unless <code>includeHeaders</code> is on.', 'Ele loga só metadados: bodies de requisição e resposta nunca são capturados, e headers ficam fora a menos que <code>includeHeaders</code> esteja ligado.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Skip it when a platform logger already records every request, or when you need sampled, business-level events: use <code>@tupik/infra</code>\'s structured logger in handlers for that. It is not an audit trail for sensitive data.',
        'Dispense quando um logger da plataforma já registra todas as requisições, ou quando precisa de eventos de negócio com amostragem: use o logger estruturado do <code>@tupik/infra</code> nos handlers para isso. Ele não é uma trilha de auditoria para dados sensíveis.',
      ),
    ),
  ],
};
