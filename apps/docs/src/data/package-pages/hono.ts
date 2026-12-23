import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { Hono } from 'hono';
import type { Context } from 'hono';
import { createApp, createModule } from '@tupik/core';
import { honoAuthenticate, toHono } from '@tupik/hono';

type AppEnv = { Variables: { user: User | undefined } };

// the user your Hono auth middleware already resolved
const v2 = createApp({ authenticate: honoAuthenticate((c: Context<AppEnv>) => c.get('user')) }).register(
  createModule().access('authenticated').get('/users/:id', { handler: (ctx) => ({ id: ctx.params.id }) }),
);

const hono = new Hono<AppEnv>();
hono.use('*', sessionMiddleware); // still runs for Tupik routes

// Tupik first; paths it has no route for go to the next handler
hono.route('/api', toHono(v2, { fallthrough: true }));
hono.get('/api/reports', legacyReports); // still Hono, for now

export default hono;`;

export const hono: PackageLanding = {
  slug: 'hono',
  name: '@tupik/hono',
  icon: 'link',
  tagline: l('Mount Tupik inside a Hono app and migrate one route at a time.', 'Monte o Tupik dentro de um app Hono e migre uma rota por vez.'),
  title: l('Migrate from Hono ', 'Migre do Hono '),
  accent: l('one route at a time.', 'uma rota por vez.'),
  lead: l(
    'Mount a Tupik app under a prefix of the Hono app you already run. Routes Tupik does not have yet keep answering from Hono, and the user Hono already resolved becomes the Tupik principal.',
    'Monte um app Tupik sob um prefixo do app Hono que já está no ar. As rotas que o Tupik ainda não tem continuam respondendo pelo Hono, e o usuário que o Hono já resolveu vira o principal do Tupik.',
  ),
  description: l(
    'Hono bridge for Tupik: toHono and tupikHandler mount a Tupik app inside Hono with fallthrough to legacy routes, and honoAuthenticate reuses the Hono user.',
    'Ponte Hono do Tupik: toHono e tupikHandler montam um app Tupik dentro do Hono com fallthrough para as rotas antigas, e o honoAuthenticate reaproveita o usuário do Hono.',
  ),
  install: 'npm i @tupik/hono',
  docs: { label: l('Read the Hono guide', 'Ler o guia do Hono'), href: '/docs/hono/' },
  facts: [
    { value: l('3', '3'), label: l('functions: toHono, tupikHandler, honoAuthenticate', 'funções: toHono, tupikHandler, honoAuthenticate') },
    { value: l('4.10+ and 5', '4.10+ e 5'), label: l('Hono, as a peer dependency', 'do Hono, como peer dependency') },
    { value: l('1', '1'), label: l('route at a time, no big rewrite', 'rota por vez, sem reescrever tudo') },
    { value: l('0', '0'), label: l('second logins for migrated routes', 'logins a mais nas rotas migradas') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What the bridge does', 'O que a ponte faz'),
      title: l('Two frameworks, one deploy', 'Dois frameworks, um deploy'),
      lead: l('The Hono app stays in charge. Tupik takes over the paths you move to it.', 'O app Hono continua no comando. O Tupik assume os caminhos que você mover para ele.'),
    },
    items: [
      {
        id: 'mount',
        icon: 'layers',
        wide: true,
        title: l('Mount under a prefix', 'Monte sob um prefixo'),
        text: l(
          '`hono.route(\'/v2\', toHono(app))` removes the prefix before Tupik matches, so `GET /v2/users/7` reaches the route `/users/:id`. `tupikHandler(app, { basePath })` does the same for `hono.all(pattern)`.',
          '`hono.route(\'/v2\', toHono(app))` tira o prefixo antes de o Tupik procurar a rota, então `GET /v2/users/7` chega em `/users/:id`. O `tupikHandler(app, { basePath })` faz o mesmo com `hono.all(padrão)`.',
        ),
      },
      {
        id: 'fallthrough',
        icon: 'repeat',
        title: l('Old routes keep working', 'As rotas antigas continuam'),
        text: l(
          'With `fallthrough: true`, a path Tupik has no route for goes to the next Hono handler. A 404 from a Tupik handler is returned as is.',
          'Com `fallthrough: true`, um caminho sem rota no Tupik vai para o próximo handler do Hono. Um 404 vindo de um handler do Tupik volta como está.',
        ),
      },
      {
        id: 'auth',
        icon: 'user-check',
        title: l('The same user on both sides', 'O mesmo usuário dos dois lados'),
        text: l('`honoAuthenticate` reads the principal your Hono middleware set, so `access` works without a second login.', 'O `honoAuthenticate` lê o principal que o seu middleware do Hono definiu, então o `access` funciona sem um segundo login.'),
      },
      {
        id: 'runtime',
        icon: 'key',
        title: l('Bindings come along', 'Os bindings vêm junto'),
        text: l('`c.env` and `c.executionCtx` reach the Tupik app as `ctx.runtime`, `waitUntil` included.', '`c.env` e `c.executionCtx` chegam ao app Tupik em `ctx.runtime`, com o `waitUntil`.'),
      },
      {
        id: 'response',
        icon: 'arrow-left',
        title: l('The Response goes back as is', 'O Response volta como está'),
        text: l('Headers and streams from Tupik reach Hono untouched.', 'Headers e streams do Tupik chegam ao Hono sem mudança.'),
      },
      {
        id: 'middleware',
        icon: 'filter',
        title: l('Your Hono middleware still runs', 'O seu middleware do Hono continua'),
        text: l('CORS, logger or auth declared before the mount run for Tupik routes too.', 'CORS, logger ou auth declarados antes da montagem rodam também nas rotas do Tupik.'),
      },
      {
        id: 'anywhere',
        icon: 'cloud',
        wide: true,
        title: l('Wherever Hono runs', 'Onde o Hono rodar'),
        text: l(
          'The result is still a Hono app: export it on Cloudflare Workers, Bun or `@hono/node-server`. The Tupik app itself is not changed, so its `notFound` stays yours.',
          'O resultado continua sendo um app Hono: exporte no Cloudflare Workers, no Bun ou no `@hono/node-server`. O app Tupik não é alterado, então o `notFound` dele continua sendo o seu.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Move a route, keep the rest', 'Mova uma rota, mantenha o resto'),
      lead: l('Delete the Hono route once its Tupik version exists. Nothing else changes.', 'Apague a rota do Hono quando a versão no Tupik existir. Nada mais muda.'),
    },
    points: [
      l('A path that exists in Tupik with another method falls through too.', 'Um caminho que existe no Tupik com outro método também segue adiante.'),
      l('Validate in Tupik: a Hono validator that reads the body first leaves it consumed.', 'Valide no Tupik: um validador do Hono que lê o corpo antes deixa o corpo consumido.'),
      l('A request that did not come through the bridge is anonymous.', 'Uma requisição que não passou pela ponte é anônima.'),
    ],
    code: usage,
    label: 'index.ts',
  },
  cta: {
    title: l('Start with one route', 'Comece por uma rota'),
    lead: l('Install it next to Hono, mount the app and move the next route when you are ready.', 'Instale junto do Hono, monte o app e mova a próxima rota quando quiser.'),
  },
};
