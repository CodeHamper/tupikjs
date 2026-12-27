import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const CSRF_CODE = `import { createApp, createModule } from '@tupik/core';
import { csrf } from '@tupik/middleware';

// Secrets come from the runtime environment, never from source control.
const CSRF_SECRET = 'replace-with-a-long-random-secret';

// «currentUser reads your session; csrf is not authentication|currentUser lê a sua sessão; csrf não é autenticação»
const app = createApp({ authenticate: (ctx) => currentUser(ctx) }).use(
  csrf({
    secret: CSRF_SECRET,
    origins: ['https://app.example.com'],
    // «binds the token to the session (from your session middleware)|liga o token à sessão (do seu middleware de sessão)»
    session: (ctx) => ctx.rawStore.get('sessionId') as string | undefined,
  }),
);

app.register(
  createModule('/api')
    // «safe route: sets __Host-tupik_csrf when the cookie is missing or invalid|rota segura: define __Host-tupik_csrf quando o cookie falta ou é inválido»
    .get('/session', { access: 'public', handler: () => ({ ok: true }) })
    // «unsafe route: needs cookie === x-csrf-token|rota insegura: exige cookie === x-csrf-token»
    .post('/orders', { access: 'authenticated', handler: () => ({ created: true }) }),
);

// Client: read the non-HttpOnly cookie and echo it in the header.
const token = document.cookie
  .split('; ')
  .find((part) => part.startsWith('__Host-tupik_csrf='))
  ?.slice('__Host-tupik_csrf='.length);

await fetch('/api/orders', {
  method: 'POST',
  headers: token === undefined ? {} : { 'x-csrf-token': token },
});`;

export const csrf: MiddlewareDoc = {
  lead: l(
    'Protect state-changing routes with a signed double-submit token: the cookie proves the client can read it, and the signature proves the value was issued by this app.',
    'Proteja rotas que mudam estado com um token double-submit assinado: o cookie prova que o cliente consegue lê-lo, e a assinatura prova que o valor foi emitido por este app.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        "<code>csrf(options: CsrfOptions): MiddlewareHandler</code>. Safe methods (<code>GET</code>, <code>HEAD</code>, <code>OPTIONS</code>, <code>TRACE</code>) ensure a valid signed cookie exists; a missing or invalid cookie gets a new token, while a valid one is never rotated. Unsafe methods require the configured header to equal the cookie and the token signature to verify. The token is a base64url 32-byte nonce plus a dot plus a base64url HMAC-SHA-256 signature over that nonce (and the <code>session</code> id, when given), produced with <code>crypto.subtle</code> and the configured <code>secret</code>. The cookie defaults to <code>__Host-tupik_csrf</code> with <code>Path=/</code>, <code>Secure</code>, <code>SameSite=Lax</code> and no <code>Domain</code>; the header defaults to <code>x-csrf-token</code>. On failure the middleware answers <code>403</code> <code>{ code: 'CSRF_INVALID', message: 'Invalid CSRF token' }</code> without calling the handler.",
        "<code>csrf(options: CsrfOptions): MiddlewareHandler</code>. Métodos seguros (<code>GET</code>, <code>HEAD</code>, <code>OPTIONS</code>, <code>TRACE</code>) garantem que existe um cookie assinado válido; um cookie ausente ou inválido recebe um token novo, enquanto um válido nunca é rotacionado. Métodos inseguros exigem que o header configurado seja igual ao cookie e que a assinatura do token confira. O token é um nonce de 32 bytes em base64url, um ponto e uma assinatura HMAC-SHA-256 em base64url sobre esse nonce (e o id da <code>session</code>, quando informado), produzida com <code>crypto.subtle</code> e o <code>secret</code> configurado. O cookie padrão é <code>__Host-tupik_csrf</code> com <code>Path=/</code>, <code>Secure</code>, <code>SameSite=Lax</code> e sem <code>Domain</code>; o header padrão é <code>x-csrf-token</code>. Em falha o middleware responde <code>403</code> <code>{ code: 'CSRF_INVALID', message: 'Invalid CSRF token' }</code> sem chamar o handler.",
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        "Register it with <code>app.use(csrf(...))</code> so every state-changing route is covered, or with <code>createModule().use(csrf(...))</code> to protect one module. Put it before the routes it protects. Read <code>secret</code> (at least 32 bytes) from your environment; rotating the secret invalidates every token already issued. Pass <code>origins</code> when browsers call the API cross-origin: an unsafe request whose <code>Origin</code> is not listed gets 403. Without <code>Origin</code> (or without <code>origins</code>), <code>Sec-Fetch-Site</code> must be <code>same-origin</code>, <code>same-site</code>, <code>none</code> or absent (older browsers and non-browser clients); <code>same-site</code> admits sibling subdomains.",
        "Registre com <code>app.use(csrf(...))</code> para cobrir todas as rotas que mudam estado, ou com <code>createModule().use(csrf(...))</code> para proteger um módulo. Coloque-o antes das rotas que ele protege. Leia <code>secret</code> (pelo menos 32 bytes) do ambiente; rotacionar o segredo invalida todos os tokens já emitidos. Passe <code>origins</code> quando navegadores chamam a API de outra origem: requisição insegura com <code>Origin</code> fora da lista recebe 403. Sem <code>Origin</code> (ou sem <code>origins</code>), o <code>Sec-Fetch-Site</code> precisa ser <code>same-origin</code>, <code>same-site</code>, <code>none</code> ou ausente (navegadores antigos e clientes fora do navegador); <code>same-site</code> admite subdomínios irmãos.",
      ),
    ),
    section(
      TITLES.example,
      code(CSRF_CODE, 'csrf.ts'),
      p(
        'A first <code>GET</code> to <code>/api/session</code> receives the token cookie. JavaScript can read it because the cookie is intentionally not <code>HttpOnly</code>; the client then echoes the same value in <code>x-csrf-token</code> on <code>POST</code>. A cross-site form cannot read the cookie, so it cannot fill the header.',
        'Um primeiro <code>GET</code> em <code>/api/session</code> recebe o cookie com o token. O JavaScript consegue lê-lo porque o cookie de propósito não é <code>HttpOnly</code>; o cliente então ecoa o mesmo valor em <code>x-csrf-token</code> no <code>POST</code>. Um formulário de outro site não consegue ler o cookie, então não consegue preencher o header.',
      ),
    ),
    section(
      TITLES.api,
      table(
        l('csrf options', 'opções do csrf'),
        [l('Option', 'Opção'), l('Type', 'Tipo'), l('Default / behavior', 'Padrão / comportamento')],
        [
          [c('secret'), c('string'), l('Required. HMAC key used to sign and verify; an empty value throws TypeError.', 'Obrigatório. Chave HMAC usada para assinar e verificar; um valor vazio lança TypeError.')],
          [
            c('keyContext'),
            c('string'),
            l('Absent. Derives the key from the secret and this label, so a secret shared with jwt gives another key. Setting it replaces the tokens already issued.', 'Ausente. Deriva a chave do segredo e deste rótulo, então um segredo dividido com o jwt gera outra chave. Definir a opção substitui os tokens já emitidos.'),
          ],
          [
            c('cookieName'),
            c('string'),
            l('__Host-tupik_csrf. Must be a valid HTTP token; the cookie is always emitted on Path=/ without Domain.', '__Host-tupik_csrf. Precisa ser um token HTTP válido; o cookie é sempre emitido em Path=/ sem Domain.'),
          ],
          [
            c('headerName'),
            c('string'),
            l('x-csrf-token. Must be a valid HTTP token; compared case-insensitively as a header name.', 'x-csrf-token. Precisa ser um token HTTP válido; comparado sem diferenciar maiúsculas como nome de header.'),
          ],
          [
            c('origins'),
            c('readonly string[]'),
            l('Absent. When set, an unlisted Origin gets 403; without Origin, Sec-Fetch-Site decides.', 'Ausente. Quando definido, Origin fora da lista recebe 403; sem Origin, o Sec-Fetch-Site decide.'),
          ],
          [
            c('session'),
            c('(ctx) => string | undefined | Promise<…>'),
            l('Absent. Session id mixed into the HMAC: a token from another session is rejected.', 'Ausente. Id da sessão incluído no HMAC: token de outra sessão é rejeitado.'),
          ],
          [
            c('secure'),
            c('boolean'),
            l('true. Emits Secure on the cookie; false is only for local HTTP development and needs a cookieName without __Host-.', 'true. Emite Secure no cookie; false serve só para desenvolvimento HTTP local e exige cookieName sem __Host-.'),
          ],
          [
            c('sameSite'),
            c("'Strict' | 'Lax' | 'None'"),
            l('Lax. None requires secure: true, otherwise the factory throws TypeError.', 'Lax. None exige secure: true; do contrário, a factory lança TypeError.'),
          ],
        ],
      ),
      p(
        "<code>interface CsrfOptions { secret: string; keyContext?: string; session?: (ctx) => string | undefined | Promise<string | undefined>; cookieName?: string; headerName?: string; origins?: readonly string[]; secure?: boolean; sameSite?: 'Strict' | 'Lax' | 'None' }</code>",
        "<code>interface CsrfOptions { secret: string; keyContext?: string; session?: (ctx) => string | undefined | Promise<string | undefined>; cookieName?: string; headerName?: string; origins?: readonly string[]; secure?: boolean; sameSite?: 'Strict' | 'Lax' | 'None' }</code>",
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('This is not authentication, session storage or a replacement for HTTPS. It proves only that the caller could read the token cookie; pair it with an authenticated session when you need identity.', 'Isto não é autenticação, armazenamento de sessão nem substituto para HTTPS. Ele prova apenas que o chamador conseguia ler o cookie do token; combine com uma sessão autenticada quando precisar de identidade.'),
        l('Use a secret of its own. If it has to be the one of <code>jwt</code>, set a different <code>keyContext</code> on each side: without it the same string is the same HMAC key.', 'Use um segredo só para o csrf. Se ele precisar ser o mesmo do <code>jwt</code>, defina um <code>keyContext</code> diferente em cada lado: sem ele, a mesma string é a mesma chave HMAC.'),
        l('The signed token has no expiry. Without <code>session</code> it is not bound to a user: a valid cookie/header pair can be replayed until the cookie is replaced, cleared or the secret changes. Pass <code>session</code> to bind it.', 'O token assinado não expira. Sem <code>session</code> ele não é ligado a um usuário: um par cookie/header válido pode ser reenviado até o cookie ser substituído, apagado ou o segredo mudar. Passe <code>session</code> para ligá-lo.'),
        l('The cookie is intentionally not <code>HttpOnly</code>, so any script running on the page, including injected XSS, can read it. Keep output escaping and a Content Security Policy.', 'O cookie de propósito não é <code>HttpOnly</code>, então qualquer script na página, inclusive XSS injetado, consegue lê-lo. Mantenha escape de saída e uma Content Security Policy.'),
        l('<code>Origin</code> is supplied by the client; non-browser clients can forge it. The exact-match check is a defense in depth, not proof of origin.', '<code>Origin</code> é fornecido pelo cliente; clientes que não são navegadores podem forjá-lo. A checagem exata é defesa em profundidade, não prova de origem.'),
        l("Safe methods are not protected. A state-changing <code>GET</code> is outside this middleware's guarantees.", 'Métodos seguros não são protegidos. Um <code>GET</code> que muda estado está fora das garantias deste middleware.'),
        l("An empty <code>secret</code> or <code>sameSite: 'None'</code> with <code>secure: false</code> throws <code>TypeError</code> when the factory is called. Existing <code>set-cookie</code> values from the handler are preserved.", "Um <code>secret</code> vazio ou <code>sameSite: 'None'</code> com <code>secure: false</code> lança <code>TypeError</code> quando a factory é chamada. Valores <code>set-cookie</code> já definidos pelo handler são preservados."),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Do not use csrf as your authentication layer, as server-side session storage or as a substitute for HTTPS. If the API is called only by trusted server-to-server clients, a bearer token or mutual TLS is the right control. If you need revocation or per-user tokens, keep the session server-side and validate it; this middleware deliberately keeps no state. Do not rely on it alone for same-site policy: set <code>SameSite</code> and a correct <code>Origin</code> allow-list as well.',
        'Não use csrf como camada de autenticação, como armazenamento de sessão no servidor nem como substituto de HTTPS. Se a API é chamada só por clientes confiáveis servidor a servidor, um token bearer ou mTLS é o controle certo. Se precisar de revogação ou tokens por usuário, mantenha a sessão no servidor e valide-a; este middleware de propósito não guarda estado. Não confie só nele para política same-site: defina <code>SameSite</code> e uma allow-list correta de <code>Origin</code> também.',
      ),
    ),
  ],
};
