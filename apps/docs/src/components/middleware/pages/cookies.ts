import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const COOKIES_CODE = `import { createApp, createModule } from '@tupik/core';
import { cookies, serializeCookie } from '@tupik/middleware';

const app = createApp();
app.use(cookies()); // «parse the cookie header once per matched request|parseia o header cookie uma vez por requisição casada»

app.register(
  createModule('/api')
    .get('/me', {
      access: 'public',
      handler: (ctx) => ({
        cookies: ctx.rawStore.get('cookies'), // «Record<string, string>|Record<string, string>»
      }),
    })
    .post('/session', {
      access: 'public',
      handler: (ctx) => {
        const value = serializeCookie('sid', 'abc123', {
          path: '/',
          httpOnly: true,
          secure: true,
          sameSite: 'Lax',
          maxAge: 60 * 60 * 24 * 7,
        });
        // «cookies() never writes set-cookie itself|o cookies() nunca escreve set-cookie sozinho»
        ctx.resHeaders.append('set-cookie', value); // «append keeps earlier cookies|append mantém cookies anteriores»
        return { ok: true };
      },
    }),
);

const response = await app.fetch(
  new Request('http://localhost/api/me', { headers: { cookie: 'theme=dark; sid=abc123' } }),
);

console.log(await response.json()); // { cookies: { theme: 'dark', sid: 'abc123' } }`;

const HELPERS_CODE = `import { parseCookies, serializeCookie } from '@tupik/middleware';

const cookies = parseCookies('theme=dark; token=abc%3D%3D'); // { theme: 'dark', token: 'abc==' }

serializeCookie('theme', 'dark');
// theme=dark; Secure; HttpOnly; SameSite=Lax  («secure defaults|padrões seguros»)

serializeCookie('theme', 'dark', { httpOnly: false, secure: false, sameSite: false });
// theme=dark  («every default turned off explicitly|cada padrão desligado explicitamente»)

serializeCookie('__Host-sid', 'abc', { path: '/' }); // «__Host- needs Secure, Path=/ and no Domain|__Host- exige Secure, Path=/ e sem Domain»

serializeCookie('sid', 'abc123', {
  path: '/',
  domain: 'example.com',
  maxAge: 60,
  expires: new Date('2030-01-01T00:00:00.000Z'),
  secure: true,
  httpOnly: true,
  sameSite: 'Lax',
  partitioned: true,
});
// sid=abc123; Path=/; Domain=example.com; Max-Age=60; Expires=Tue, 01 Jan 2030 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax; Partitioned`;

export const cookies: MiddlewareDoc = {
  lead: l(
    'Read the cookie header once, store a decoded record for handlers, and serialize Set-Cookie values in the documented attribute order.',
    'Leia o header cookie uma vez, guarde um registro decodificado para os handlers e serialize valores Set-Cookie na ordem documentada.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        "<code>cookies(): MiddlewareHandler</code> reads only <code>ctx.req.headers.get('cookie')</code>, parses it and stores the record at <code>ctx.rawStore.get('cookies')</code>. It never adds a <code>set-cookie</code> response header: the handler decides whether and when to write one. The package also exports the two building blocks: <code>parseCookies(header)</code> for the request side and <code>serializeCookie(name, value, options?)</code> for the response side.",
        "<code>cookies(): MiddlewareHandler</code> lê apenas <code>ctx.req.headers.get('cookie')</code>, faz o parse e guarda o registro em <code>ctx.rawStore.get('cookies')</code>. Ele nunca adiciona um header de resposta <code>set-cookie</code>: o handler decide se e quando escrever um. O pacote também exporta as duas peças: <code>parseCookies(header)</code> para o lado da requisição e <code>serializeCookie(name, value, options?)</code> para o lado da resposta.",
      ),
      list(
        l('<code>parseCookies(null)</code> and an empty header return <code>{}</code>; empty segments and pairs without <code>=</code> are ignored.', '<code>parseCookies(null)</code> e um header vazio retornam <code>{}</code>; segmentos vazios e pares sem <code>=</code> são ignorados.'),
        l('Values are percent-decoded with <code>decodeURIComponent</code>; a malformed escape keeps the raw value instead of throwing.', 'Valores são decodificados com <code>decodeURIComponent</code>; um escape malformado mantém o valor bruto em vez de lançar erro.'),
        l('Pairs split on the first <code>=</code>, so <code>token=abc==</code> parses as <code>abc==</code>, and a later duplicate name wins.', 'Os pares são divididos no primeiro <code>=</code>, então <code>token=abc==</code> vira <code>abc==</code>, e um nome duplicado posterior vence.'),
        l('A <code>__proto__</code> name becomes an own property; it never mutates <code>Object.prototype</code> or the record prototype.', 'Um nome <code>__proto__</code> vira propriedade própria; ele nunca altera <code>Object.prototype</code> nem o protótipo do registro.'),
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        "Register it before the routes that read cookies, with <code>app.use(cookies())</code> for the whole app or <code>createModule('/api').use(cookies())</code> for one module. Middleware runs on matched routes only, so engine responses such as 404, 413 and validation errors do not parse cookies. The parsed record is request-scoped and available to later middleware and to the handler.",
        "Registre antes das rotas que leem cookies, com <code>app.use(cookies())</code> para o app inteiro ou <code>createModule('/api').use(cookies())</code> para um módulo. Middleware só roda em rotas casadas, então respostas do engine como 404, 413 e erros de validação não fazem parse de cookies. O registro é escopo da requisição e fica disponível para middlewares seguintes e para o handler.",
      ),
    ),
    section(
      TITLES.example,
      code(COOKIES_CODE, 'cookies.ts'),
      p(
        'The helpers are independent of the middleware when you only need one side. In this example the value contains <code>=</code> and is percent-encoded on the wire:',
        'Os helpers são independentes do middleware quando você só precisa de um lado. Neste exemplo o valor contém <code>=</code> e vai com percent-encoding na rede:',
      ),
      code(HELPERS_CODE, 'helpers.ts'),
    ),
    section(
      TITLES.api,
      table(
        l('cookies API', 'API de cookies'),
        [l('Export', 'Export'), l('Signature', 'Assinatura'), l('Behavior', 'Comportamento')],
        [
          [
            c('cookies'),
            c('cookies(): MiddlewareHandler'),
            l("Parses the request header and stores the record at ctx.rawStore.get('cookies'). Adds no response header.", "Faz o parse do header da requisição e guarda o registro em ctx.rawStore.get('cookies'). Não adiciona header de resposta."),
          ],
          [
            c('parseCookies'),
            c('parseCookies(header: string | null): Record<string, string>'),
            l('Trims segments, splits on the first =, percent-decodes each value, keeps the last duplicate and ignores empty or pair-less segments.', 'Remove espaços dos segmentos, divide no primeiro =, decodifica cada valor, mantém a última duplicata e ignora segmentos vazios ou sem par.'),
          ],
          [
            c('serializeCookie'),
            c('serializeCookie(name: string, value: string, options?: CookieOptions): string'),
            l('Percent-encodes the value with encodeURIComponent and emits Path, Domain, Max-Age, Expires, Secure, HttpOnly, SameSite, Partitioned in that order.', 'Codifica o valor com encodeURIComponent e emite Path, Domain, Max-Age, Expires, Secure, HttpOnly, SameSite, Partitioned nessa ordem.'),
          ],
          [
            c('CookieOptions'),
            c('{ path?, domain?, maxAge?, expires?, secure?, httpOnly?, sameSite?, partitioned? }'),
            l('secure and httpOnly default to true, sameSite to Lax (false omits it). path and domain reject CR, LF and ;. maxAge must be a safe integer; expires must be a valid Date.', 'secure e httpOnly são true por padrão, sameSite é Lax (false o omite). path e domain rejeitam CR, LF e ;. maxAge precisa ser inteiro seguro; expires precisa ser um Date válido.'),
          ],
        ],
      ),
      p(
        "Attribute order is fixed: <code>Path</code>, <code>Domain</code>, <code>Max-Age</code>, <code>Expires</code>, <code>Secure</code>, <code>HttpOnly</code>, <code>SameSite</code>, <code>Partitioned</code>. <code>Secure</code>, <code>HttpOnly</code> and <code>SameSite=Lax</code> are on by default, so <code>serializeCookie('session', 'abc123')</code> returns <code>session=abc123; Secure; HttpOnly; SameSite=Lax</code>; turn each off explicitly with <code>false</code>. <code>maxAge: 0</code> (or a negative value) is allowed and is the usual way to delete a cookie.",
        "A ordem dos atributos é fixa: <code>Path</code>, <code>Domain</code>, <code>Max-Age</code>, <code>Expires</code>, <code>Secure</code>, <code>HttpOnly</code>, <code>SameSite</code>, <code>Partitioned</code>. <code>Secure</code>, <code>HttpOnly</code> e <code>SameSite=Lax</code> vêm ligados por padrão, então <code>serializeCookie('session', 'abc123')</code> retorna <code>session=abc123; Secure; HttpOnly; SameSite=Lax</code>; desligue cada um explicitamente com <code>false</code>. <code>maxAge: 0</code> (ou um valor negativo) é permitido e é a forma usual de apagar um cookie.",
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('This package does not sign or encrypt cookies. The value is only percent-encoded, so a client can read and change it; use a signed or encrypted format when the value carries trust.', 'Este pacote não assina nem criptografa cookies. O valor só recebe percent-encoding, então o cliente pode lê-lo e alterá-lo; use um formato assinado ou criptografado quando o valor carregar confiança.'),
        l('serializeCookie throws TypeError for a name that is not an HTTP token, a non-string value, CR/LF or ; in path/domain, a maxAge that is not a safe integer, an invalid expires, an unknown sameSite, a non-boolean flag, SameSite=None without Secure, or a broken prefix rule.', 'serializeCookie lança TypeError para um nome que não é token HTTP, um valor que não é string, CR/LF ou ; em path/domain, um maxAge que não é inteiro seguro, um expires inválido, um sameSite desconhecido, uma flag que não é booleana, SameSite=None sem Secure ou uma regra de prefixo violada.'),
        l('parseCookies never throws for malformed percent-encoding, but it does not unquote values: a="b" keeps the quotes. It also ignores a segment without =.', 'parseCookies nunca lança por percent-encoding malformado, mas não remove aspas: a="b" mantém as aspas. Ele também ignora um segmento sem =.'),
        l("Prefix rules are enforced: <code>__Host-</code> needs <code>Secure</code>, <code>path: '/'</code> and no <code>domain</code>; <code>__Secure-</code> needs <code>Secure</code>. Size limits are not checked; keep names, paths and domains within the browser limits yourself.", "As regras de prefixo são aplicadas: <code>__Host-</code> exige <code>Secure</code>, <code>path: '/'</code> e nenhum <code>domain</code>; <code>__Secure-</code> exige <code>Secure</code>. Limites de tamanho não são checados; mantenha nomes, paths e domínios dentro dos limites do navegador."),
        l("Because the middleware adds no <code>set-cookie</code>, deleting or rotating a cookie is always an explicit handler decision. <code>ctx.header('set-cookie', ...)</code> uses <code>Headers.set</code> and replaces an earlier value; to set several cookies, use <code>ctx.resHeaders.append('set-cookie', ...)</code>.", "Como o middleware não adiciona <code>set-cookie</code>, apagar ou rotacionar um cookie é sempre uma decisão explícita do handler. <code>ctx.header('set-cookie', ...)</code> usa <code>Headers.set</code> e substitui um valor anterior; para definir vários cookies, use <code>ctx.resHeaders.append('set-cookie', ...)</code>."),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        "Skip <code>cookies()</code> when you only read or write a few cookies: the core context already has <code>ctx.cookie(name)</code> (parsed once, percent-decoded) and <code>ctx.setCookie(name, value, options?)</code> (appends a <code>Set-Cookie</code> with the same secure defaults). Do not use this module as a session store or as authentication: it performs no signing, encryption, rotation or validation, so a cookie value must be verified by your own logic before it grants access. For stateless tokens, use <code>jwt</code>; for server-side sessions, keep the state in a store and put only an opaque id in the cookie.",
        "Dispense <code>cookies()</code> quando só lê ou escreve alguns cookies: o contexto do core já tem <code>ctx.cookie(nome)</code> (parse uma vez, percent-decoded) e <code>ctx.setCookie(nome, valor, opções?)</code> (acrescenta um <code>Set-Cookie</code> com os mesmos padrões seguros). Não use este módulo como session store nem como autenticação: ele não faz assinatura, criptografia, rotação ou validação, então o valor do cookie precisa ser verificado pela sua lógica antes de conceder acesso. Para tokens sem estado, use <code>jwt</code>; para sessões no servidor, guarde o estado em um store e coloque só um id opaco no cookie.",
      ),
    ),
  ],
};
