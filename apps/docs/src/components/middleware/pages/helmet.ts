import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const HELMET_CODE = `import { helmet } from '@tupik/middleware';

app.use(helmet({
  hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: false }, // «opt-in|opcional»
  contentSecurityPolicy: "default-src 'self'", // «explicit value overrides the app's|valor explícito sobrescreve o da app»
  referrerPolicy: 'strict-origin-when-cross-origin',
}));`;

export const helmet: MiddlewareDoc = {
  lead: l(
    'Add a conservative set of security headers to matched responses, without overwriting values the app already set.',
    'Adicione um conjunto conservador de headers de segurança às respostas casadas, sem sobrescrever valores que a app já definiu.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        "<code>helmet(options?: HelmetOptions): MiddlewareHandler</code>. Adds security headers and does not overwrite values the app already set (only an explicit <code>contentSecurityPolicy</code> option overrides the app's CSP).",
        "<code>helmet(options?: HelmetOptions): MiddlewareHandler</code>. Adiciona headers de segurança e não sobrescreve valores já definidos pela app (só a opção explícita <code>contentSecurityPolicy</code> sobrescreve a CSP da app).",
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it with <code>app.use(helmet())</code> before routes so every matched response gets the headers. Set HSTS only when the public site is HTTPS; <code>hsts: true</code> uses <code>max-age=15552000</code> and <code>includeSubDomains</code>.',
        'Registre com <code>app.use(helmet())</code> antes das rotas para que toda resposta casada receba os headers. Defina HSTS só quando o site público for HTTPS; <code>hsts: true</code> usa <code>max-age=15552000</code> e <code>includeSubDomains</code>.',
      ),
    ),
    section(TITLES.example, code(HELMET_CODE, 'helmet.ts')),
    section(
      TITLES.api,
      table(
        l('helmet headers', 'headers do helmet'),
        [l('Header', 'Header'), l('Default value', 'Valor padrão')],
        [
          [c('x-content-type-options'), c('nosniff')],
          [c('x-frame-options'), c('DENY')],
          [c('referrer-policy'), '<code>no-referrer</code> (<code>referrerPolicy</code>)'],
          [c('cross-origin-opener-policy'), c('same-origin')],
          [c('cross-origin-resource-policy'), c('same-origin')],
          [c('permissions-policy'), c('camera=(), microphone=(), geolocation=()')],
          [
            c('content-security-policy'),
            "<code>default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'</code> (<code>contentSecurityPolicy</code>, <code>false</code> = off)",
          ],
          [
            c('strict-transport-security'),
            l('off; hsts: true = max-age=15552000; includeSubDomains', 'desligado; hsts: true = max-age=15552000; includeSubDomains'),
          ],
        ],
      ),
      p(
        '<code>HelmetOptions = { contentSecurityPolicy?: string | false; hsts?: boolean | HstsOptions; referrerPolicy?: string }</code> · <code>HstsOptions = { maxAge: number; includeSubDomains?: boolean; preload?: boolean }</code>',
        '<code>HelmetOptions = { contentSecurityPolicy?: string | false; hsts?: boolean | HstsOptions; referrerPolicy?: string }</code> · <code>HstsOptions = { maxAge: number; includeSubDomains?: boolean; preload?: boolean }</code>',
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('helmet does not replace application policy: it only sets defaults, so CSP, CORS and authorization still need deliberate choices.', 'helmet não substitui a política da aplicação: ele só define padrões, então CSP, CORS e autorização ainda exigem escolhas deliberadas.'),
        l('Headers do not reach engine-generated 404, 413 or validation errors; add them in <code>onError</code>/<code>onSend</code> if needed.', 'Os headers não chegam a 404, 413 ou erros de validação gerados pelo engine; adicione-os em <code>onError</code>/<code>onSend</code> se precisar.'),
        l('A strict CSP can block inline scripts and third-party frames; test the policy before enabling it in production.', 'Uma CSP estrita pode bloquear scripts inline e frames de terceiros; teste a política antes de ativá-la em produção.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        'If a CDN or reverse proxy already sets the same headers, choose one owner to avoid duplicated or conflicting values. Do not rely on helmet for authentication, input validation or transport security on its own.',
        'Se um CDN ou proxy reverso já define os mesmos headers, escolha um único dono para evitar valores duplicados ou conflitantes. Não conte com o helmet para autenticação, validação de entrada ou segurança de transporte sozinho.',
      ),
    ),
  ],
};
