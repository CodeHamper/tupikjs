import { l } from '../i18n';
import { code, list, p, section, type ContentGuide } from '../guide-blocks';
import sessionApp from '../snippets/session-app.fragment.ts?raw';
import sessionClient from '../snippets/session-client.fragment.ts?raw';
import tenantApp from '../snippets/tenant-app.fragment.ts?raw';
import webhooksApp from '../snippets/webhooks-app.fragment.ts?raw';

/** Receitas de login, tenant e webhooks. Exemplos conferidos com tsc contra o código dos pacotes (strict). */

const sessionCsrf: ContentGuide = {
  slug: 'recipes/session-csrf',
  lead: l(
    'Log users in with a server-side session, bind the CSRF token to that session and let the session feed access.',
    'Faça login com sessão no servidor, ligue o token CSRF a essa sessão e deixe a sessão alimentar o access.',
  ),
  sections: [
    section(
      l('The pieces', 'As peças'),
      list(
        l(
          '<a href="/docs/middleware/session/"><code>session</code></a> keeps the login on the server. The browser holds only a random id in <code>__Host-tupik_session</code> (Secure, HttpOnly, SameSite=Lax); the store sees only its SHA-256.',
          '<a href="/docs/middleware/session/"><code>session</code></a> guarda o login no servidor. O navegador só tem um id aleatório em <code>__Host-tupik_session</code> (Secure, HttpOnly, SameSite=Lax); o store só vê o SHA-256 dele.',
        ),
        l(
          '<a href="/docs/middleware/csrf/"><code>csrf({ session: sessions })</code></a> signs the token with the session id, so a token from one session fails on another.',
          '<a href="/docs/middleware/csrf/"><code>csrf({ session: sessions })</code></a> assina o token com o id da sessão, então o token de uma sessão falha em outra.',
        ),
        l(
          '<code>createApp({ authenticate })</code> reads the session and returns the principal. <code>access</code> does the rest: 401 without login, 403 for a denied policy, 404 for someone else\'s record.',
          '<code>createApp({ authenticate })</code> lê a sessão e devolve o principal. O <code>access</code> faz o resto: 401 sem login, 403 quando a política nega o acesso, 404 para o registro de outro usuário.',
        ),
      ),
    ),
    section(
      l('Server', 'Servidor'),
      p(
        'Register <code>session</code> before <code>csrf</code>. Run <code>D1SessionStore.schema()</code> once as a migration. <code>authenticate</code> runs after the middleware, so it can read <code>sessions.get(ctx)</code>.',
        'Registre o <code>session</code> antes do <code>csrf</code>. Rode <code>D1SessionStore.schema()</code> uma vez como migration. O <code>authenticate</code> roda depois dos middlewares, então pode ler <code>sessions.get(ctx)</code>.',
      ),
      code(sessionApp, 'app.ts'),
    ),
    section(
      l('Browser', 'Navegador'),
      p(
        'The CSRF cookie is not HttpOnly on purpose: the page reads it and sends it back in <code>x-csrf-token</code>. Safe methods (GET, HEAD, OPTIONS) issue or refresh the cookie. Unsafe methods need the header to match the cookie and the signature to match the session.',
        'O cookie CSRF não é HttpOnly, de propósito: a página o lê e o envia de volta no header <code>x-csrf-token</code>. Métodos seguros (GET, HEAD, OPTIONS) emitem ou renovam o cookie. Métodos inseguros exigem que o header coincida com o cookie e que a assinatura coincida com a sessão.',
      ),
      code(sessionClient, 'client.ts'),
      p(
        'After login the session id changes, so the old token no longer matches. The next GET replaces it; read the cookie again before the next POST.',
        'Depois do login o id da sessão muda, então o token antigo deixa de valer. O próximo GET troca o cookie; leia o cookie de novo antes do próximo POST.',
      ),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          '<code>403 CSRF_INVALID</code> on login: the page sent no GET before the POST, or sent a token from before the last login.',
          '<code>403 CSRF_INVALID</code> no login: a página não fez um GET antes do POST, ou enviou o token de antes do último login.',
        ),
        l(
          'A request from an <code>Origin</code> outside <code>origins</code> gets 403, even with a valid token.',
          'Uma requisição com <code>Origin</code> fora de <code>origins</code> recebe 403, mesmo com token válido.',
        ),
        l(
          '<code>__Host-</code> cookies need HTTPS. On plain <code>http://localhost</code> use <code>cookie: { name, secure: false }</code> in <code>session</code> and <code>cookieName</code> plus <code>secure: false</code> in <code>csrf</code>, only in development.',
          'Cookies <code>__Host-</code> exigem HTTPS. Em <code>http://localhost</code>, sem HTTPS, use <code>cookie: { name, secure: false }</code> no <code>session</code> e <code>cookieName</code> com <code>secure: false</code> no <code>csrf</code>, só em desenvolvimento.',
        ),
        l(
          'A request that was running when its session was destroyed cannot write it back (memory, D1, PostgreSQL and Redis stores). With <code>KVSessionStore</code>, logout can take about a minute to reach every location, and a request that started before the logout can still write the session back in that window. Use <code>D1SessionStore</code> when revocation must be immediate.',
          'Uma requisição que estava rodando quando a sessão foi destruída não consegue regravá-la (stores de memória, D1, PostgreSQL e Redis). Com <code>KVSessionStore</code>, o logout pode levar cerca de um minuto para chegar a todos os locais, e uma requisição iniciada antes do logout ainda pode regravar a sessão nessa janela. Use <code>D1SessionStore</code> quando a revogação precisa ser imediata.',
        ),
      ),
    ),
  ],
};

const multiTenant: ContentGuide = {
  slug: 'recipes/multi-tenant',
  lead: l(
    'Each request belongs to one workspace. The id comes from the request, but only a verified membership lets it through.',
    'Cada requisição pertence a um workspace. O id vem da requisição, mas só um vínculo conferido o deixa passar.',
  ),
  sections: [
    section(
      l('Resolve and verify the tenant', 'Resolver e conferir o tenant'),
      p(
        '<a href="/docs/middleware/tenant/"><code>tenant</code></a> reads the id from <code>x-workspace-id</code> (<code>from: \'header\'</code>), from a subdomain (<code>from: \'subdomain\'</code> with <code>baseDomain</code>) or from your function. <code>verify(ctx, id)</code> is mandatory: the factory throws without it. Whatever it returns is the tenant; <code>false</code>, <code>null</code> or <code>undefined</code> answer <code>403 TENANT_FORBIDDEN</code>.',
        '<a href="/docs/middleware/tenant/"><code>tenant</code></a> lê o id de <code>x-workspace-id</code> (<code>from: \'header\'</code>), de um subdomínio (<code>from: \'subdomain\'</code> com <code>baseDomain</code>) ou da sua função. O <code>verify(ctx, id)</code> é obrigatório: a factory lança erro se ele faltar. O que ele devolve é o tenant; <code>false</code>, <code>null</code> ou <code>undefined</code> respondem <code>403 TENANT_FORBIDDEN</code>.',
      ),
      p(
        'Without an id the middleware answers <code>400 TENANT_REQUIRED</code> (unless <code>required: false</code>), and an id outside <code>/^[A-Za-z0-9_-]{1,128}$/</code> answers <code>400 TENANT_INVALID</code>.',
        'Sem id, o middleware responde <code>400 TENANT_REQUIRED</code> (salvo <code>required: false</code>), e um id fora de <code>/^[A-Za-z0-9_-]{1,128}$/</code> responde <code>400 TENANT_INVALID</code>.',
      ),
    ),
    section(
      l('Scope every query', 'Prender toda consulta'),
      p(
        'Pass <code>getTenantId(ctx)</code> to every query, so a record of another workspace is simply not found. Use <code>workspaces.get(ctx)</code> for the typed tenant in an <code>access</code> policy, such as "only owners delete".',
        'Passe <code>getTenantId(ctx)</code> para toda consulta, então o registro de outro workspace simplesmente não aparece. Use <code>workspaces.get(ctx)</code> para ler o tenant tipado numa política de <code>access</code>, como "só o dono apaga".',
      ),
      code(tenantApp, 'projects.ts'),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          '<code>verify</code> runs as middleware, before <code>access</code>. Read the user with <code>await ctx.getPrincipal()</code>: it runs <code>authenticate</code> once per request and <code>access</code> reuses the result. Register the session middleware that <code>authenticate</code> reads before <code>tenant</code>.',
          'O <code>verify</code> roda como middleware, antes do <code>access</code>. Leia o usuário com <code>await ctx.getPrincipal()</code>: ele roda o <code>authenticate</code> uma vez por requisição e o <code>access</code> reaproveita o resultado. Registre antes do <code>tenant</code> o middleware de sessão que o <code>authenticate</code> lê.',
        ),
        l(
          'A query without the tenant id in the filter leaks across workspaces. <a href="/docs/lint/"><code>tupik-lint</code></a> flags lookups by <code>ctx.params</code> without a tenant or owner in the same filter.',
          'Consulta sem o id do tenant no filtro vaza entre workspaces. O <a href="/docs/lint/"><code>tupik-lint</code></a> aponta consultas por <code>ctx.params</code> sem tenant ou dono no mesmo filtro.',
        ),
        l(
          'Caching <code>verify</code> results makes a removed member keep access until the cache expires. Keep the TTL short.',
          'Guardar em cache o resultado do <code>verify</code> faz um membro removido manter acesso até o cache expirar. Use TTL curto.',
        ),
      ),
    ),
  ],
};

const webhooks: ContentGuide = {
  slug: 'recipes/webhooks',
  lead: l(
    'Accept webhooks only with a valid signature, drop repeated deliveries and make your own write endpoints safe to retry.',
    'Aceite webhooks só com assinatura válida, descarte entregas repetidas e deixe os seus endpoints de escrita seguros para nova tentativa.',
  ),
  sections: [
    section(
      l('Verify the signature', 'Conferir a assinatura'),
      p(
        '<a href="/docs/middleware/webhook-signature/"><code>webhookSignature</code></a> has presets: <code>github</code> (<code>x-hub-signature-256</code>, <code>sha256=</code> hex), <code>stripe</code> (<code>stripe-signature</code> with <code>t=</code> and <code>v1=</code>) and <code>asaas</code> (static token in <code>asaas-access-token</code>). The HMAC is compared in constant time. With a timestamp, a delivery older than <code>toleranceSec</code> (300 s by default) fails. A failure answers <code>401 WEBHOOK_SIGNATURE_INVALID</code>; a body over <code>maxBytes</code> (1 MiB) answers 413.',
        '<a href="/docs/middleware/webhook-signature/"><code>webhookSignature</code></a> tem presets: <code>github</code> (<code>x-hub-signature-256</code>, hex com <code>sha256=</code>), <code>stripe</code> (<code>stripe-signature</code> com <code>t=</code> e <code>v1=</code>) e <code>asaas</code> (token fixo em <code>asaas-access-token</code>). O HMAC é comparado em tempo constante. Com carimbo de tempo, entrega mais velha que <code>toleranceSec</code> (300 s por padrão) falha. A falha responde <code>401 WEBHOOK_SIGNATURE_INVALID</code>; corpo acima de <code>maxBytes</code> (1 MiB) responde 413.',
      ),
      p(
        'The route is <code>access: \'public\'</code> because there is no user: the signature is what authenticates the caller. <code>secret</code> also takes a list, for rotation.',
        'A rota é <code>access: \'public\'</code> porque não há usuário: a assinatura é o que autentica quem chama. O <code>secret</code> também aceita uma lista, para rotação.',
      ),
    ),
    section(
      l('Drop repeated deliveries', 'Descartar entregas repetidas'),
      p(
        'Providers retry. With a <code>store</code>, the delivery id (<code>x-github-delivery</code>, or the event <code>id</code> for Stripe and Asaas) is remembered for <code>dedupeTtlMs</code> (24 h). While the first attempt is still running, a repeat answers <code>503</code> with <code>Retry-After</code>, so the provider retries later. After a success, a repeat answers <code>200 { duplicate: true }</code> without running the handler. If the handler throws or answers 4xx or 5xx, the id is released so the next retry runs. A crashed attempt is released after <code>pendingTtlMs</code> (5 min).',
        'Os provedores tentam de novo. Com um <code>store</code>, o id da entrega (<code>x-github-delivery</code>, ou o <code>id</code> do evento no Stripe e no Asaas) fica guardado por <code>dedupeTtlMs</code> (24 h). Enquanto a primeira tentativa ainda roda, uma repetição responde <code>503</code> com <code>Retry-After</code>, para o provedor tentar mais tarde. Depois do sucesso, uma repetição responde <code>200 { duplicate: true }</code> sem rodar o handler. Se o handler lançar um erro ou responder 4xx ou 5xx, o id é liberado e a próxima tentativa roda. Uma tentativa que travou é liberada depois de <code>pendingTtlMs</code> (5 min).',
      ),
    ),
    section(
      l('Idempotent writes for your clients', 'Escritas idempotentes para os seus clientes'),
      p(
        '<a href="/docs/middleware/idempotency/"><code>idempotency</code></a> covers your own POST and PATCH routes. The first response per <code>Idempotency-Key</code>, principal and route is stored and replayed with <code>idempotent-replayed: true</code>. The same key with another body answers <code>422 IDEMPOTENCY_KEY_REUSED</code>; a retry while the first is running answers <code>409 IDEMPOTENCY_IN_PROGRESS</code>. Errors are not stored. Without a <code>principal</code>, every caller shares the keys; on an authenticated route, pass one.',
        '<a href="/docs/middleware/idempotency/"><code>idempotency</code></a> cobre as suas rotas POST e PATCH. A primeira resposta por <code>Idempotency-Key</code>, principal e rota fica guardada e é repetida com <code>idempotent-replayed: true</code>. A mesma chave com outro corpo responde <code>422 IDEMPOTENCY_KEY_REUSED</code>; nova tentativa enquanto a primeira roda responde <code>409 IDEMPOTENCY_IN_PROGRESS</code>. Erros não são guardados. Sem <code>principal</code>, todos os chamadores compartilham as chaves; em rota autenticada, passe um.',
      ),
      code(webhooksApp, 'app.ts'),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          '<code>KVTtlStore</code> can race: two copies of the same delivery may both run. Use <code>D1TtlStore</code> or <code>MemoryTtlStore</code>, where <code>add</code> is atomic.',
          'O <code>KVTtlStore</code> pode ter condição de corrida: duas cópias da mesma entrega podem rodar. Use <code>D1TtlStore</code> ou <code>MemoryTtlStore</code>, onde o <code>add</code> é atômico.',
        ),
        l(
          'A Hono or proxy layer that reads the body first breaks the signature. The bytes must reach the middleware untouched.',
          'Uma camada Hono ou proxy que lê o corpo antes quebra a assinatura. Os bytes precisam chegar intactos ao middleware.',
        ),
        l(
          '<code>idempotency</code> runs before <code>access</code>, so <code>principal</code> reads the caller with <code>await ctx.getPrincipal()</code>. The id is hashed into the key and never stored; <code>access</code> reuses the same principal.',
          'O <code>idempotency</code> roda antes do <code>access</code>, então o <code>principal</code> lê quem chama com <code>await ctx.getPrincipal()</code>. O id entra no hash da chave e nunca é guardado; o <code>access</code> reaproveita o mesmo principal.',
        ),
      ),
    ),
  ],
};

export const authRecipes: readonly ContentGuide[] = [sessionCsrf, multiTenant, webhooks];
