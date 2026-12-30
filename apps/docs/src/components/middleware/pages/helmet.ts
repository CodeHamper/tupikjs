import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const HELMET_CODE = `import { helmet } from '@tupik/middleware';

app.use(helmet({
  hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: false }, // «opt-in|opcional»
  contentSecurityPolicy: "default-src 'self'", // «explicit value overrides the app's|valor explícito sobrescreve o da app»
  referrerPolicy: 'strict-origin-when-cross-origin',
}));`;

const PAGES_CSP_CODE = `import { helmet } from '@tupik/middleware';
import { INLINE_STYLE_HASHES } from '@tupik/pages';

app.use(
  helmet({
    contentSecurityPolicy: [
      "default-src 'none'",
      "script-src 'self'",
      // «viewTransition only when viewTransitions is on|viewTransition só com viewTransitions ligado»
      \`style-src 'self' \${INLINE_STYLE_HASHES.island} \${INLINE_STYLE_HASHES.viewTransition}\`,
      "img-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'", // «page forms post to their own URL|formulários de página postam na própria URL»
    ].join('; '),
  }),
);`;

export const helmet: MiddlewareDoc = {
  lead: l(
    'Add a conservative set of security headers to matched responses, without overwriting values the app already set.',
    'Adicione um conjunto conservador de headers de segurança às respostas casadas, sem sobrescrever valores que o app já definiu.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        "<code>helmet(options?: HelmetOptions): MiddlewareHandler</code>. Adds security headers and does not overwrite values the app already set (only an explicit <code>contentSecurityPolicy</code> option overrides the app's CSP).",
        "<code>helmet(options?: HelmetOptions): MiddlewareHandler</code>. Adiciona headers de segurança e não sobrescreve valores já definidos pelo app (só a opção explícita <code>contentSecurityPolicy</code> sobrescreve a CSP da app).",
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
      l('With @tupik/pages', 'Com @tupik/pages'),
      p(
        "The default CSP (<code>default-src 'none'; ...</code>) blocks what a <code>@tupik/pages</code> page loads: its same-origin scripts and stylesheets, and the inline blocks of the default document. Those are an inline <code>&lt;style&gt;</code> with <code>tupik-island{display:contents}</code> on every page, a second one with <code>@view-transition{navigation:auto}</code> when <code>viewTransitions</code> is on, the speculation-rules script when <code>prefetch</code> is on (unless <code>prefetchRules: 'header'</code>), <code>consentGate()</code> and any inline <code>head.scripts</code>. To serve pages behind <code>helmet()</code>, pass a policy of your own.",
        "A CSP padrão (<code>default-src 'none'; ...</code>) bloqueia o que uma página do <code>@tupik/pages</code> carrega: seus scripts e folhas de estilo da mesma origem e os blocos inline do documento padrão. São eles um <code>&lt;style&gt;</code> inline com <code>tupik-island{display:contents}</code> em toda página, um segundo com <code>@view-transition{navigation:auto}</code> quando <code>viewTransitions</code> está ligado, o script de speculation rules quando <code>prefetch</code> está ligado (a menos que <code>prefetchRules: 'header'</code>), o <code>consentGate()</code> e qualquer <code>head.scripts</code> inline. Para servir páginas atrás do <code>helmet()</code>, passe uma política própria.",
      ),
      code(PAGES_CSP_CODE, 'helmet.ts'),
      list(
        l(
          "The string replaces the whole default policy, so repeat the default directives you still want (<code>frame-ancestors</code>, <code>base-uri</code>). <code>INLINE_STYLE_HASHES.island</code> is <code>'sha256-V+zaJ1xn6x5MLpHONka0E7zlPMxYJL8PnkaNPe/fY5k='</code> and <code>INLINE_STYLE_HASHES.viewTransition</code> is <code>'sha256-SREix9zPMZHrSuo8zRSjb672r1gsHIh96MJuaZq6iJo='</code>.",
          "A string substitui a política padrão inteira, então repita as diretivas padrão que ainda quiser (<code>frame-ancestors</code>, <code>base-uri</code>). <code>INLINE_STYLE_HASHES.island</code> é <code>'sha256-V+zaJ1xn6x5MLpHONka0E7zlPMxYJL8PnkaNPe/fY5k='</code> e <code>INLINE_STYLE_HASHES.viewTransition</code> é <code>'sha256-SREix9zPMZHrSuo8zRSjb672r1gsHIh96MJuaZq6iJo='</code>.",
        ),
        l(
          "With <code>prefetch</code> on, set <code>prefetchRules: 'header'</code> or add <code>'inline-speculation-rules'</code> to <code>script-src</code>.",
          "Com <code>prefetch</code> ligado, use <code>prefetchRules: 'header'</code> ou adicione <code>'inline-speculation-rules'</code> ao <code>script-src</code>.",
        ),
        l(
          '<code>consentGate()</code> needs its hash in <code>script-src</code> (or a nonce your own <code>document</code> writes), and so does each inline <code>head.scripts</code> entry.',
          'O <code>consentGate()</code> precisa do próprio hash no <code>script-src</code> (ou de um nonce que o seu <code>document</code> escreva), e o mesmo vale para cada entrada inline de <code>head.scripts</code>.',
        ),
        l(
          '<code>createPages</code> checks the inline styles and speculation rules only against the CSP in its own <code>headers</code> option. It does not see the headers <code>helmet()</code> adds at runtime, so a policy here that blocks them fails silently in the browser.',
          'O <code>createPages</code> confere os estilos inline e as speculation rules só contra a CSP da sua própria opção <code>headers</code>. Ele não vê os headers que o <code>helmet()</code> adiciona em tempo de execução, então uma política aqui que os bloqueie falha em silêncio no navegador.',
        ),
      ),
    ),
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
        'Se um CDN ou proxy reverso já define os mesmos headers, escolha um único dono para evitar valores duplicados ou conflitantes. Não conte sozinho com o helmet para autenticação, validação de entrada ou segurança de transporte.',
      ),
    ),
  ],
};
