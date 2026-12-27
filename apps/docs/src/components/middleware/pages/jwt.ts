import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const JWT_CODE = `import { createApp, createModule } from '@tupik/core';
import { jwt, signJwt, verifyJwt } from '@tupik/middleware';

const secret = env.JWT_SECRET; // «at least 32 bytes|pelo menos 32 bytes»
const admin = createModule('/admin')
  .use(jwt({ secret, audience: 'api', issuer: 'https://auth.example', clockToleranceSec: 5 }))
// «rotation: kid → secret; a token with an unknown kid is rejected|rotação: kid → segredo; token com kid desconhecido é rejeitado»
// jwt({ secret: { '2026-12': env.JWT_SECRET, '2026-11': env.JWT_SECRET_OLD } })
  .get('/me', { access: 'authenticated', handler: (ctx) => ({ claims: ctx.rawStore.get('jwt.claims') }) });

// «the verified claims become the principal that access checks|as claims verificadas viram o principal que o access confere»
const app = createApp({ authenticate: (ctx) => ctx.rawStore.get('jwt.claims') ?? null }).register(admin);

const token = await signJwt({ sub: 'u_1', aud: 'api', iss: 'https://auth.example' }, secret, { expiresInSec: 3600 });
// GET /admin/me + authorization: Bearer <token> → 200 { claims: { sub: 'u_1', ... } }
// «no token|sem token» → 401 { code: 'UNAUTHORIZED', message: 'Missing bearer token' }
//            www-authenticate: Bearer realm="tupik"

const result = await verifyJwt(token, secret);
if (result.valid) console.log(result.payload.sub); // 'u_1'
else console.log(result.reason); // 'Token expired' | 'Missing exp claim' | 'Invalid audience' | 'Unknown key id' | ...`;

export const jwt: MiddlewareDoc = {
  lead: l(
    'Verify HMAC-signed bearer tokens with WebCrypto and expose the claims to the matched handler through ctx.rawStore.',
    'Verifique tokens Bearer assinados com HMAC usando WebCrypto e exponha as claims ao handler casado via ctx.rawStore.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        '<code>jwt(options: JwtOptions): MiddlewareHandler</code>. Reads a <code>Bearer</code> token from <code>authorization</code> (or the raw value of a custom <code>header</code>), verifies HMAC HS256/HS384/HS512 with <code>crypto.subtle</code> and checks <code>exp</code>/<code>nbf</code>/<code>iat</code> with <code>clockToleranceSec</code> leeway. <code>exp</code> is required by default (<code>requireExp: false</code> to opt out), <code>audience</code>/<code>issuer</code> are checked when given, secrets shorter than 32 bytes throw at creation and a <code>kid → secret</code> map enables key rotation. On success the payload goes to <code>ctx.rawStore</code> under <code>\'jwt\'</code> and <code>\'jwt.claims\'</code>. On failure: <code>401</code> <code>{ code: \'UNAUTHORIZED\' }</code> plus <code>www-authenticate</code>.',
        '<code>jwt(options: JwtOptions): MiddlewareHandler</code>. Lê um token <code>Bearer</code> de <code>authorization</code> (ou o valor cru de um <code>header</code> customizado), verifica HMAC HS256/HS384/HS512 com <code>crypto.subtle</code> e checa <code>exp</code>/<code>nbf</code>/<code>iat</code> com tolerância <code>clockToleranceSec</code>. <code>exp</code> é obrigatório por padrão (<code>requireExp: false</code> desliga), <code>audience</code>/<code>issuer</code> são checados quando informados, um segredo com menos de 32 bytes faz a criação lançar um erro, e um mapa <code>kid → segredo</code> permite rotação de chave. Em caso de sucesso o payload vai para <code>ctx.rawStore</code> em <code>\'jwt\'</code> e <code>\'jwt.claims\'</code>. Em falha: <code>401</code> <code>{ code: \'UNAUTHORIZED\' }</code> mais <code>www-authenticate</code>.',
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Put <code>.use(jwt(...))</code> before the protected routes of a module. <code>alg: none</code> and algorithms outside <code>algorithms</code> are always rejected; a <code>secret</code> under 32 bytes (UTF-8) throws at setup, in <code>signJwt</code> and in <code>verifyJwt</code>. With <code>required: false</code>, requests without a token continue without a payload (an invalid token is still 401).',
        'Coloque <code>.use(jwt(...))</code> antes das rotas protegidas do módulo. <code>alg: none</code> e algoritmos fora de <code>algorithms</code> são sempre rejeitados; um <code>secret</code> com menos de 32 bytes (UTF-8) lança um erro ao ser configurado, em <code>signJwt</code> e em <code>verifyJwt</code>. Com <code>required: false</code>, requisições sem token seguem sem payload (um token inválido continua 401).',
      ),
    ),
    section(TITLES.example, code(JWT_CODE, 'auth.ts')),
    section(
      TITLES.api,
      table(
        l('jwt exports', 'exports do jwt'),
        [l('Export', 'Export'), l('Signature', 'Assinatura')],
        [
          [c('JwtOptions'), c("{ secret: JwtSecret; algorithms?: JwtAlgorithm[]; header?: string; required?: boolean; requireExp?: boolean; audience?: string | string[]; issuer?: string | string[]; clockToleranceSec?: number; keyContext?: string }")],
          [c('signJwt'), c('(payload: JwtPayload, secret: string, options?: SignJwtOptions) => Promise<string>')],
          [c('verifyJwt'), c('(token: string, secret: JwtSecret, options?: VerifyJwtOptions) => Promise<JwtVerifyResult>')],
          [
            c('JwtSecret'),
            l(`${c('string | Readonly<Record<string, string>>')} (kid → secret map for rotation)`, `${c('string | Readonly<Record<string, string>>')} (mapa kid → segredo para rotação)`),
          ],
          [c('deriveHmacKey'), c("(secret: string, context: string, hash?: 'SHA-256' | 'SHA-384' | 'SHA-512') => Promise<CryptoKey>")],
          [c('base64UrlEncode'), c('(bytes: Uint8Array) => string')],
          [
            c('base64UrlDecode'),
            l(`${c('(input: string) => Uint8Array')} (strict; throws TypeError on invalid input)`, `${c('(input: string) => Uint8Array')} (estrito; lança TypeError em entrada inválida)`),
          ],
          [c('JwtAlgorithm'), c("'HS256' | 'HS384' | 'HS512'")],
          [c('JwtPayload'), c('Record<string, unknown>')],
          [c('JwtHeader'), c('{ alg: string; typ?: string; [key: string]: unknown }')],
          [c('SignJwtOptions'), c('{ algorithm?: JwtAlgorithm; expiresInSec?: number; header?: Record<string, unknown>; keyContext?: string }')],
          [c('VerifyJwtOptions'), c('{ algorithms?: readonly JwtAlgorithm[]; requireExp?: boolean; audience?: string | string[]; issuer?: string | string[]; clockToleranceSec?: number; keyContext?: string; now?: number }')],
          [c('JwtVerifyResult'), c('{ valid: true; header: JwtHeader; payload: JwtPayload } | { valid: false; reason: string }')],
        ],
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('jwt is not a session store: there is no revocation, refresh, logout or central user record. A stolen token is valid until it expires.', 'jwt não é um session store: não há revogação, refresh, logout ou registro central de usuários. Um token roubado vale até expirar.'),
        l('Only HMAC HS256/HS384/HS512 are supported; asymmetric keys are not. Pass <code>audience</code> and <code>issuer</code> so a token minted for another service is rejected.', 'Só HMAC HS256/HS384/HS512 são suportados; chaves assimétricas não. Passe <code>audience</code> e <code>issuer</code> para rejeitar token emitido para outro serviço.'),
        l('The secret is the HMAC key, so the same string in <code>jwt</code> and <code>csrf</code> is one key for both. Use one secret per use, or set a different <code>keyContext</code> on each side: the key is then derived from the secret and that label (HKDF-SHA-256). <code>signJwt</code>, <code>verifyJwt</code> and <code>jwt</code> need the same value. It is off by default; turning it on refuses the tokens signed before.', 'O segredo é a chave HMAC, então a mesma string no <code>jwt</code> e no <code>csrf</code> é uma chave só para os dois. Use um segredo por uso, ou defina um <code>keyContext</code> diferente em cada lado: a chave passa a ser derivada do segredo e desse rótulo (HKDF-SHA-256). <code>signJwt</code>, <code>verifyJwt</code> e <code>jwt</code> precisam do mesmo valor. Vem desligado; ao ligar, os tokens assinados antes são recusados.'),
        l('An invalid token is always 401, even with <code>required: false</code>; only a missing token may pass through.', 'Um token inválido é sempre 401, mesmo com <code>required: false</code>; só a ausência de token pode passar.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Use a full identity provider or a session layer when you need revocation, roles stored server-side or asymmetric signing. Leave public routes outside the module that carries the jwt middleware.',
        'Use um provedor de identidade completo ou uma camada de sessão quando precisar de revogação, papéis guardados no servidor ou assinatura assimétrica. Deixe rotas públicas fora do módulo que carrega o middleware jwt.',
      ),
    ),
  ],
};
