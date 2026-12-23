import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const CORS_CODE = `import { cors } from '@tupik/middleware';

createModule('/api')
  .use(cors({
    origin: (origin) => origin.endsWith('.example.com'), // «string, list or predicate|string, lista ou predicado»
    allowedHeaders: ['content-type', 'authorization'],
    exposedHeaders: ['ratelimit-remaining'],
    credentials: true,
    maxAge: 600,
  }))
  .options('/*path', { access: 'public', handler: () => undefined })
  .get('/items', { access: 'public', handler: () => [] });

// OPTIONS /api/items + origin + access-control-request-method: GET
// → 204, access-control-allow-methods: GET,HEAD,PUT,PATCH,POST,DELETE
//   vary: origin`;

export const cors: MiddlewareDoc = {
  lead: l(
    'Cross-Origin Resource Sharing for browser clients: answer preflights and attach the headers that let an allowed origin read a response.',
    'Cross-Origin Resource Sharing para clientes de navegador: responda preflights e anexe os headers que permitem a uma origem autorizada ler a resposta.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        '<code>cors(options?: CorsOptions): MiddlewareHandler</code>. A preflight (<code>OPTIONS</code> with <code>access-control-request-method</code>) is answered with <code>204</code> without calling <code>next()</code>. A reflected origin adds <code>vary: origin</code>; a disallowed origin simply gets no <code>access-control-allow-origin</code> (the browser enforces the policy).',
        '<code>cors(options?: CorsOptions): MiddlewareHandler</code>. Um preflight (<code>OPTIONS</code> com <code>access-control-request-method</code>) é respondido com <code>204</code> sem chamar <code>next()</code>. Uma origem refletida adiciona <code>vary: origin</code>; uma origem não permitida apenas não recebe <code>access-control-allow-origin</code> (o navegador aplica a política).',
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it with <code>.use()</code> before the routes it should protect. <code>app.use(cors())</code> covers every route, runs before module middleware and also answers preflights for paths without an <code>OPTIONS</code> route. On a module, a preflight only reaches the middleware when the router matches an <code>OPTIONS</code> route, so declare <code>.options(\'/*path\', ...)</code> in the same module.',
        'Registre com <code>.use()</code> antes das rotas que ele deve proteger. <code>app.use(cors())</code> cobre todas as rotas, roda antes dos middlewares do módulo e também responde preflights de caminhos sem rota <code>OPTIONS</code>. Num módulo, um preflight só chega ao middleware quando o roteador casa uma rota <code>OPTIONS</code>, então declare <code>.options(\'/*path\', ...)</code> no mesmo módulo.',
      ),
    ),
    section(TITLES.example, code(CORS_CODE, 'cors.ts')),
    section(
      TITLES.api,
      table(
        l('cors options', 'opções do cors'),
        [l('Option', 'Opção'), l('Type', 'Tipo'), l('Default / behavior', 'Padrão / comportamento')],
        [
          [c('origin'), c('CorsOrigin'), l("'*' (never reflects). string, list or predicate reflect the Origin and add vary: origin.", "'*' (nunca reflete). Uma string, uma lista ou um predicado refletem o Origin e adicionam vary: origin.")],
          [c('methods'), c('readonly string[]'), l('GET,HEAD,PUT,PATCH,POST,DELETE (preflight only).', 'GET,HEAD,PUT,PATCH,POST,DELETE (só no preflight).')],
          [c('allowedHeaders'), c('readonly string[]'), l('Echoes access-control-request-headers when omitted.', 'Ecoa access-control-request-headers quando omitido.')],
          [c('exposedHeaders'), c('readonly string[]'), l('access-control-expose-headers on actual responses.', 'access-control-expose-headers nas respostas reais.')],
          [c('credentials'), c('boolean'), l('Sends access-control-allow-credentials: true. Requires an explicit origin (throws with \'*\').', 'Envia access-control-allow-credentials: true. Exige um origin explícito (com \'*\', lança um erro).')],
          [c('allowNullOrigin'), c('boolean'), l('false: Origin null is never reflected.', 'false: Origin null nunca é refletido.')],
          [c('maxAge'), c('number'), l('Preflight access-control-max-age, in seconds.', 'access-control-max-age do preflight, em segundos.')],
        ],
      ),
      p(
        '<code>type CorsOrigin = string | readonly string[] | ((origin: string) =&gt; boolean)</code>',
        '<code>type CorsOrigin = string | readonly string[] | ((origin: string) =&gt; boolean)</code>',
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('With <code>module.use(cors())</code>, a preflight needs a matched OPTIONS route; without one the engine answers before cors runs. <code>app.use(cors())</code> has no such limit.', 'Com <code>module.use(cors())</code>, um preflight precisa de uma rota OPTIONS casada; sem ela o engine responde antes de o cors rodar. <code>app.use(cors())</code> não tem esse limite.'),
        l('<code>origin: \'*\'</code> never reflects the request origin; combined with <code>credentials: true</code> it throws at creation.', '<code>origin: \'*\'</code> nunca reflete a origem da requisição; com <code>credentials: true</code> faz a criação lançar um erro.'),
        l('The opaque <code>Origin: null</code> is never reflected unless <code>allowNullOrigin: true</code>, even by a predicate that accepts everything.', 'O <code>Origin: null</code> opaco nunca é refletido sem <code>allowNullOrigin: true</code>, nem por um predicado que aceita tudo.'),
        l('Headers do not reach engine-generated 404, 413 or validation errors; add them in <code>onError</code>/<code>onSend</code>.', 'Os headers não chegam a 404, 413 ou erros de validação gerados pelo engine; adicione-os em <code>onError</code>/<code>onSend</code>.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Skip it for same-origin apps and server-to-server clients, where the browser policy does not apply. CORS is not authentication: pair it with jwt or your own authorization checks before exposing private data.',
        'Dispense para apps da mesma origem e clientes servidor-a-servidor, onde a política do navegador não se aplica. CORS não é autenticação: combine com jwt ou suas próprias checagens de autorização antes de expor dados privados.',
      ),
    ),
  ],
};
