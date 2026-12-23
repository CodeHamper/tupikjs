import { l } from '@site-data/i18n';
import { COURSE_URL, VERSION } from '@site-data/site';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { TerminalCard } from '../../components/framework-docs/TerminalCard.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';

const appCode = `import { createApp, createModule } from '@tupik/core';
import { serve } from '@tupik/node';

const health = createModule().get('/health', {
  access: 'public',
  handler: (ctx) => ctx.json({ ok: true }),
});

const app = createApp().register(health);
serve(app, { port: 3000 });`;

const moduleCode = `import { createModule } from '@tupik/core';

export const users = createModule('/users')
  .get('/:id', {
    access: 'public',
    handler: (ctx) => ({ id: ctx.params.id }),
  })
  .post('/', {
    access: 'authenticated',
    handler: (ctx) => ctx.status(201).json({ createdBy: ctx.principal.id }),
  });

// app.ts
// createApp({ authenticate: (ctx) => sessions.get(ctx.cookie('sid')) ?? null })
//   .register(health).register(users);`;

const accessCode = `import { createModule, defineErrors } from '@tupik/core';

const errors = defineErrors({
  POST_LOCKED: { status: 423, title: 'Post is locked' },
});

export const posts = createModule('/posts')
  .access('authenticated') // module default; a route's own access wins
  .get('/:id', {
    // BOLA guard: someone else's post answers 404
    access: { owner: async (ctx) => (await db.post(ctx.params.id))?.authorId },
    handler: (ctx) => db.post(ctx.params.id),
  })
  .delete('/:id', {
    access: (ctx) => ctx.principal.role === 'admin',
    errors: [errors.POST_LOCKED],
    handler: (ctx) => ctx.fail('POST_LOCKED'),
  });`;

const testCode = `const response = await app.fetch(new Request('http://localhost/health'));
console.log(response.status); // 200
console.log(await response.json()); // { ok: true }`;

export default defineFrameworkDocPage({
  slug: 'quickstart',
  lead: l(
    'A module declares routes, the app registers them and the driver delivers the response. There are no decorators and no reflection.',
    'Um módulo declara rotas, o app as registra e o driver entrega a resposta. Não há decorators nem reflexão.',
  ),
  children: (
    <>
      <h2>
        <T en="1. Install" pt="1. Instalar" />
      </h2>
      <P
        en={
          <>
            Node.js 22 or 24 (22.12 or newer) and TypeScript 5.4+ with native ESM (<code>"type": "module"</code>).
          </>
        }
        pt={
          <>
            Node.js 22 ou 24 (22.12 ou mais novo) e TypeScript 5.4+ com ESM nativo (<code>"type": "module"</code>).
          </>
        }
      />
      <TerminalCard
        command="pnpm add @tupik/core @tupik/node"
        note={l(
          `Version ${VERSION} on npm. With npm: npm install @tupik/core @tupik/node. New project: npm create tupik@latest.`,
          `Versão ${VERSION} no npm. Com npm: npm install @tupik/core @tupik/node. Projeto novo: npm create tupik@latest.`,
        )}
      />

      <h2>
        <T en="2. Create the app" pt="2. Criar o app" />
      </h2>
      <P
        en={
          <>
            <code>createModule()</code> returns a fluent builder; each HTTP method takes{' '}
            <code>{'{ access, handler }'}</code>. Every route declares <code>access</code>: there is no implicit public
            route, so a forgotten rule is a type error and <code>register</code> refuses it at startup.{' '}
            <code>createApp().register(module)</code> compiles the routes into the Radix router.
          </>
        }
        pt={
          <>
            <code>createModule()</code> devolve um builder fluente; cada método HTTP recebe{' '}
            <code>{'{ access, handler }'}</code>. Toda rota declara <code>access</code>: não existe rota pública
            implícita, então uma regra esquecida é erro de tipo e o <code>register</code> a recusa ao iniciar.{' '}
            <code>createApp().register(modulo)</code> compila as rotas no roteador Radix.
          </>
        }
      />
      <CodeBlock code={appCode} label="app.ts" />

      <h2>
        <T en="3. First endpoint" pt="3. Primeiro endpoint" />
      </h2>
      <P
        en={
          <>
            Handlers may return a <code>Response</code>, an object (serialized as JSON), a string, or use the context
            helpers: <code>ctx.json</code>, <code>ctx.text</code>, <code>ctx.html</code>, <code>ctx.status</code>.
            Without a <code>params</code> schema, <code>ctx.params</code> is a{' '}
            <code>Record&lt;string, string&gt;</code>; declare one in <a href="/docs/schema/"><code>schema</code></a>{' '}
            for a validated, typed id.
          </>
        }
        pt={
          <>
            Handlers podem devolver uma <code>Response</code>, um objeto (serializado como JSON), uma string ou usar os
            helpers do contexto: <code>ctx.json</code>, <code>ctx.text</code>, <code>ctx.html</code>,{' '}
            <code>ctx.status</code>. Sem schema de <code>params</code>, <code>ctx.params</code> é um{' '}
            <code>Record&lt;string, string&gt;</code>; declare um em <a href="/docs/schema/"><code>schema</code></a>{' '}
            para ter um id validado e tipado.
          </>
        }
      />
      <CodeBlock code={moduleCode} label="users.ts" />

      <h2>
        <T en="4. Access, owners and errors" pt="4. Acesso, dono e erros" />
      </h2>
      <P
        en={
          <>
            <code>access</code> takes <code>'public'</code>, <code>'authenticated'</code>, a policy{' '}
            <code>(ctx) =&gt; boolean</code> or <code>{'{ auth, check, owner }'}</code>. It runs after the middleware
            and before the handler: no principal answers 401, a denied policy 403, and an <code>owner</code> that is
            not the principal 404 (the record's existence is not revealed). <code>ctx.principal</code> is typed by the
            rule. <code>defineErrors</code> declares error codes once; a route lists the ones it may raise and{' '}
            <code>ctx.fail(code)</code> answers <code>application/problem+json</code>. The{' '}
            <a href="/docs/security/">security model</a> explains each piece.
          </>
        }
        pt={
          <>
            <code>access</code> aceita <code>'public'</code>, <code>'authenticated'</code>, uma política{' '}
            <code>(ctx) =&gt; boolean</code> ou <code>{'{ auth, check, owner }'}</code>. Roda depois do middleware e
            antes do handler. Sem principal, a resposta é 401; se a política nega, 403; se o <code>owner</code> não é o
            principal, 404, para não revelar que o registro existe. <code>ctx.principal</code> é tipado pela regra.{' '}
            <code>defineErrors</code> declara os códigos de erro uma vez; a rota lista os erros que ela pode lançar e{' '}
            <code>ctx.fail(code)</code> responde <code>application/problem+json</code>. O{' '}
            <a href="/docs/security/">modelo de segurança</a> explica cada peça.
          </>
        }
      />
      <CodeBlock code={accessCode} label="posts.ts" />

      <h2>
        <T en="5. Test without a server" pt="5. Testar sem servidor" />
      </h2>
      <P
        en={
          <>
            <code>app.fetch(request)</code> is the universal port: tests call the app directly, no port opened.
          </>
        }
        pt={
          <>
            <code>app.fetch(request)</code> é a porta universal: testes chamam o app direto, sem abrir porta.
          </>
        }
      />
      <CodeBlock code={testCode} label="app.test.ts" />

      <h2>
        <T en="Next steps" pt="Próximos passos" />
      </h2>
      <P
        en={
          <>
            The <a href="/docs/security/">security model</a> covers access rules in depth and the{' '}
            <a href="/docs/#guides">recipes</a> show whole features. For a guided path, there is a free course:{' '}
            <a href={COURSE_URL} rel="noopener">
              Course: Intro to Tupik
            </a>{' '}
            .
          </>
        }
        pt={
          <>
            O <a href="/docs/security/">modelo de segurança</a> detalha as regras de acesso e as{' '}
            <a href="/docs/#guides">receitas</a> mostram funcionalidades inteiras. Para um caminho guiado, há um curso
            gratuito:{' '}
            <a href={COURSE_URL} rel="noopener">
              Curso: Introdução ao Tupik
            </a>
            .
          </>
        }
      />
    </>
  ),
});
