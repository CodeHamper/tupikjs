import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const COMPRESS_CODE = `import { compress } from '@tupik/middleware';

const rows = Array.from({ length: 500 }, (_, id) => ({ id, name: 'item-' + id }));

createModule()
  .use(compress({
    threshold: 1024,
    encodings: ['gzip', 'deflate'],
    // «skip pages that mix a secret with reflected input (BREACH)|pule páginas que misturam segredo com entrada refletida (BREACH)»
    filter: (ctx) => !ctx.req.url.includes('/account'),
  }))
  .get('/report', { access: 'public', handler: (ctx) => ctx.json({ rows }) });

// accept-encoding: gzip → content-encoding: gzip, vary: accept-encoding, content-length removed`;

export const compress: MiddlewareDoc = {
  lead: l(
    'Compress response bodies with the standard CompressionStream, negotiating gzip or deflate from accept-encoding.',
    'Comprima corpos de resposta com o CompressionStream padrão, negociando gzip ou deflate a partir do accept-encoding.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        `<code>compress(options?: CompressOptions): MiddlewareHandler</code>. Compresses with the standard <code>CompressionStream</code> (gzip or deflate, negotiated from <code>accept-encoding</code> in server order) when <code>content-length</code> is at least <code>threshold</code> bytes (default 1024) or, without <code>content-length</code>, the type is textual (compressed as it streams, never buffered or measured) and <code>filter(ctx, response)</code>, when given, returns <code>true</code>. Sets <code>content-encoding</code> and <code>vary: accept-encoding</code> and removes <code>content-length</code>.`,
        `<code>compress(options?: CompressOptions): MiddlewareHandler</code>. Comprime com o <code>CompressionStream</code> padrão (gzip ou deflate, negociado pelo <code>accept-encoding</code> na ordem do servidor) quando o body tem pelo menos <code>threshold</code> bytes (padrão 1024), medidos pelo <code>content-length</code>, ou, sem <code>content-length</code>, quando o tipo é textual (comprimido enquanto flui, sem buffer nem medição), e o <code>filter(ctx, response)</code>, se informado, devolve <code>true</code>. Define <code>content-encoding</code> e <code>vary: accept-encoding</code> e remove <code>content-length</code>.`,
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it with <code>.use(compress())</code> before the routes that return compressible bodies. It only wraps downstream responses, so it can sit next to cors, rateLimit and logger in the same chain.',
        'Registre com <code>.use(compress())</code> antes das rotas que retornam corpos comprimíveis. Ele só envolve as respostas seguintes, então pode ficar ao lado de cors, rateLimit e logger na mesma cadeia.',
      ),
    ),
    section(TITLES.example, code(COMPRESS_CODE, 'compress.ts')),
    section(
      TITLES.api,
      table(
        l('compress options', 'opções do compress'),
        [l('Type', 'Tipo'), l('Shape', 'Formato')],
        [
          [c('CompressOptions'), c('{ threshold?: number; encodings?: readonly CompressEncoding[]; filter?: (ctx, response: Response) => boolean }')],
          [c('CompressEncoding'), c("'gzip' | 'deflate'")],
        ],
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('It skips 204/304 (and other bodyless or partial statuses), already encoded bodies, <code>text/event-stream</code>, <code>cache-control: no-transform</code> and HEAD.', 'Ignora 204/304 (e outros status sem body ou parciais), bodies já codificados, <code>text/event-stream</code>, <code>cache-control: no-transform</code> e HEAD.'),
        l('Compressing weakens a strong ETag: the middleware converts it to a weak tag, so caches and conditional requests still behave.', 'Comprimir enfraquece um ETag forte: o middleware o converte em tag fraca, então caches e requisições condicionais continuam funcionando.'),
        l('Compression costs CPU per request; below the threshold (by <code>content-length</code>) the body is passed through untouched. Textual bodies without <code>content-length</code> are always compressed.', 'Compressão custa CPU por requisição; abaixo do threshold (pelo <code>content-length</code>) o body passa intacto. Bodies textuais sem <code>content-length</code> são sempre comprimidos.'),
        l('Compressing a response that mixes a secret (CSRF token, session data) with attacker-controlled input exposes it to BREACH; turn those routes off with <code>filter</code>.', 'Comprimir uma resposta que mistura segredo (token CSRF, dados de sessão) com entrada do atacante a expõe ao BREACH; desligue essas rotas com <code>filter</code>.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'Do not compress tiny responses, already compressed payloads or long-lived streams. If a CDN or reverse proxy already compresses, adding it again only spends CPU without shrinking the transfer.',
        'Não comprima respostas minúsculas, payloads já comprimidos ou streams de longa duração. Se um CDN ou proxy reverso já comprime, comprimir de novo só gasta CPU sem reduzir a transferência.',
      ),
    ),
  ],
};
