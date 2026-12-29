import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { OpenApiContractSections } from '../../components/framework-docs/openapi-contract.js';

const generate = `import { createApp, createModule } from '@tupik/core';
import { generateOpenApiDocument } from '@tupik/openapi';

const routes = createModule('/api')
  .get('/health', { access: 'public', handler: (ctx) => ctx.json({ ok: true }) })
  .get('/users/:id', { access: 'authenticated', handler: (ctx) => ({ id: ctx.params.id }) });

const app = createApp({ authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) }).register(routes);

const document = generateOpenApiDocument(app, {
  info: { title: 'Tupik API', version: '1.0.0' },
  securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
});`;

const output = `{
  "openapi": "3.1.0",
  "info": { "title": "Tupik API", "version": "1.0.0" },
  "paths": {
    "/api/health": {
      "get": {
        "operationId": "getApiHealth",
        "tags": ["api"],
        "x-access": "public",
        "security": [],
        "responses": { "200": { "description": "Successful response" } }
      }
    },
    "/api/users/{id}": {
      "get": {
        "operationId": "getApiUsersById",
        "tags": ["api"],
        "x-access": "authenticated",
        "security": [{ "bearer": [] }],
        "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
        "responses": {
          "200": { "description": "Successful response" },
          "401": { "description": "Unauthorized", "content": { "application/problem+json": { "...": "code: UNAUTHORIZED" } } }
        }
      }
    }
  },
  "components": { "securitySchemes": { "bearer": { "type": "http", "scheme": "bearer", "bearerFormat": "JWT" } } }
}`;

// zod stays here: the snippet shows a schemaConverter for a third-party validator
const converter = `import { z } from 'zod';
import { generateOpenApiDocument, type SchemaConverter } from '@tupik/openapi';

// «Turns any Standard Schema into JSON Schema (here, with Zod 4).|Converte qualquer Standard Schema em JSON Schema (aqui, com Zod 4).»
const schemaConverter: SchemaConverter = (schema) =>
  schema instanceof z.ZodType ? z.toJSONSchema(schema) : {};

const document = generateOpenApiDocument(app, { schemaConverter });`;

const security = `const document = generateOpenApiDocument(app, {
  securitySchemes: {
    bearer: { type: 'http', scheme: 'bearer' },
    apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key' },
  },
  securityScheme: 'bearer', // «with two schemes, say which one access uses|com dois esquemas, diga qual o access usa»
  // «override one route; undefined keeps what access gives; a public route keeps []|sobrescreve uma rota; undefined mantém o que o access dá; rota pública fica com []»
  routeSecurity: (route) => (route.path.startsWith('/partners') ? [{ apiKey: [] }] : undefined),
});`;


const events = `const document = generateOpenApiDocument(app, {
  openapiVersion: '3.2.0',
  // «the JSON in data of each event; undefined for the other routes|o JSON em data de cada evento; undefined nas outras rotas»
  eventStream: (route) => (route.path === '/events' ? Message : undefined),
});`;

const serveDoc = `const docs = createModule().get('/openapi.json', {
  access: 'public',
  handler: (ctx) => ctx.json(document),
});`;

export default defineFrameworkDocPage({
  slug: 'openapi',
  lead: l(
    'The generator turns the routes registered in the app into an OpenAPI 3.1 or 3.2 document.',
    'O gerador converte as rotas registradas no app em um documento OpenAPI 3.1 ou 3.2.',
  ),
  children: (
    <>
      <h2>
        <T en="Generation" pt="Geração" />
      </h2>
      <P
        en={
          <>
            <code>generateOpenApiDocument(app, options)</code> reads <code>method</code>, <code>path</code> and{' '}
            <code>schema</code> from each route. <code>:id</code> parameters become <code>{'{id}'}</code> and are
            listed as path parameters (typed by the <code>params</code> schema when present, else <code>string</code>);
            the properties of the <code>query</code> and <code>headers</code> schemas become query and header
            parameters. Each operation gets a stable, unique <code>operationId</code> and a tag from the first path
            segment (override with <code>tags</code>).
          </>
        }
        pt={
          <>
            <code>generateOpenApiDocument(app, options)</code> lê <code>method</code>, <code>path</code> e{' '}
            <code>schema</code> de cada rota. Parâmetros <code>:id</code> viram <code>{'{id}'}</code> e entram como
            parâmetros de path (com o tipo do schema de <code>params</code>, se houver, senão <code>string</code>); as
            propriedades dos schemas de <code>query</code> e <code>headers</code> viram parâmetros de query e de header.
            Cada operação ganha um <code>operationId</code> estável e único e uma tag pelo primeiro segmento do path
            (troque com <code>tags</code>).
          </>
        }
      />
      <CodeBlock code={generate} label="openapi.ts" />
      <CodeBlock code={output} label="openapi.json" />

      <h2>
        <T en="OpenAPI 3.2 and event streams" pt="OpenAPI 3.2 e streams de eventos" />
      </h2>
      <P
        en={
          <>
            The default is 3.1.0. With <code>openapiVersion: '3.2.0'</code>, a route that answers{' '}
            <code>text/event-stream</code> has each event described by <code>itemSchema</code>, data classes included.
            The rest of the document is the same in both versions.
          </>
        }
        pt={
          <>
            O padrão é 3.1.0. Com <code>openapiVersion: '3.2.0'</code>, uma rota que responde{' '}
            <code>text/event-stream</code> tem cada evento descrito em <code>itemSchema</code>, com as classes de dados.
            O resto do documento é igual nas duas versões.
          </>
        }
      />
      <CodeBlock code={events} label="openapi.ts" />

      <h2>schemaConverter</h2>
      <P
        en={
          <>
            Standard Schema does not expose structure, so the JSON Schema conversion is pluggable. Without a converter,
            the generator uses the schema's <code>jsonSchema</code> property and throws when it is missing (Zod,
            Valibot), naming the route; <code>onMissingConverter: 'warn'</code> logs a warning and emits{' '}
            <code>{'{}'}</code> instead.
          </>
        }
        pt={
          <>
            Standard Schema não expõe estrutura, então a conversão para JSON Schema é plugável. Sem conversor, o gerador
            usa a propriedade <code>jsonSchema</code> do schema e lança um erro, com o nome da rota, se ela não existir
            (é o caso de Zod e Valibot); <code>onMissingConverter: 'warn'</code> só avisa e emite <code>{'{}'}</code>.
          </>
        }
      />
      <CodeBlock code={converter} label="converter.ts" />

      <h2>
        <T en="Security" pt="Segurança" />
      </h2>
      <P
        en={
          <>
            Each operation takes its security from the route's <code>access</code>: <code>[]</code> on public routes,
            the scheme when a principal is required, <code>[{'{'}{'}'}, {'{'} bearer: [] {'}'}]</code> for{' '}
            <code>auth: 'optional'</code>. The scheme is <code>securityScheme</code>, or the only entry of{' '}
            <code>securitySchemes</code>; with several schemes and no <code>securityScheme</code>, the generator throws
            on the first route that needs a principal, unless the document sets <code>security</code>, which that route
            then inherits. Operations also get <code>x-access</code> (<code>public</code>,{' '}
            <code>authenticated</code>, <code>policy</code>, <code>owner</code>), <code>x-data-class</code> on fields
            marked with <code>classify</code>, and one <code>application/problem+json</code> response per status with
            the <code>code</code> enum (declared <code>errors</code> plus the 401, 403 and 404 of the access rule).{' '}
            <code>routeSecurity</code> overrides a single operation, except on a public route, which always keeps{' '}
            <code>[]</code>. The <a href="/docs/audit/">audit page</a> covers
            the CI checks built on the same metadata.
          </>
        }
        pt={
          <>
            Cada operação deriva o campo security do <code>access</code> da rota: <code>[]</code> em rota pública, o esquema
            quando exige principal, <code>[{'{'}{'}'}, {'{'} bearer: [] {'}'}]</code> com{' '}
            <code>auth: 'optional'</code>. O esquema é o <code>securityScheme</code>, ou a única entrada de{' '}
            <code>securitySchemes</code>; com vários esquemas e sem <code>securityScheme</code>, o gerador lança um erro
            na primeira rota que exige principal, a menos que o documento defina <code>security</code>, que essa rota
            então herda. As operações também ganham <code>x-access</code> (<code>public</code>,{' '}
            <code>authenticated</code>, <code>policy</code>, <code>owner</code>), <code>x-data-class</code> nos campos
            marcados com <code>classify</code> e uma resposta <code>application/problem+json</code> por status com o
            enum de <code>code</code> (os <code>errors</code> declarados mais o 401, 403 e 404 da regra de acesso). O{' '}
            <code>routeSecurity</code> sobrescreve uma operação, exceto em rota pública, que sempre fica com{' '}
            <code>[]</code>. A <a href="/docs/audit/">página de auditoria</a> cobre
            as checagens de CI feitas com os mesmos metadados.
          </>
        }
      />
      <CodeBlock code={security} label="security.ts" />


      <OpenApiContractSections />

      <h2>
        <T en="Serving the document" pt="Servir o documento" />
      </h2>
      <CodeBlock code={serveDoc} label="docs-route.ts" />
    </>
  ),
});
