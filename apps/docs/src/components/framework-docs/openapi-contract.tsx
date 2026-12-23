import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from './prose.js';

const contract = `import * as s from '@tupik/schema/builders'; // «or any Standard Schema: Zod, Valibot...|ou qualquer Standard Schema: Zod, Valibot...»

const User = s.object({ id: s.string(), name: s.string() });
const NewUser = s.object({ name: s.string() });

export const users = createModule('/users').post('/', {
  access: 'authenticated',
  // «validates the body, cuts undeclared response fields, documents 201|valida o body, corta campos não declarados da resposta, documenta 201»
  schema: { body: NewUser, response: { 201: User } },
  handler: (ctx) => ctx.status(201).json({ id: '1', name: ctx.body.name }),
});

// «client side: result.data is { id: string; name: string }|no cliente: result.data é { id: string; name: string }»
const result = await createTypedClient<typeof app>({ baseUrl }).post('/users', { body: { name: 'Tupi' } });`;

const contractCli = `$ npx tupik contract snapshot ./dist/app.js --out contract.json
snapshot written: contract.json (12 routes)

$ npx tupik contract check ./dist/app.js --baseline contract.json --fail-on-breaking --fail-on-weakening
WARNING access-changed GET /orders/:id (owner/required -> public/none)
BREAKING route-removed DELETE /users/:id
WEAKENED access-weakened GET /orders/:id (owner/required -> public/none)
exit code 1`;

export function OpenApiContractSections() {
  return (
    <>
      <h2>
        <T en="One contract, end to end" pt="Um contrato, de ponta a ponta" />
      </h2>
      <P
        en={
          <>
            The route <code>schema</code> is the single source. At runtime, the <code>body</code>, <code>query</code>,{' '}
            <code>params</code> and <code>headers</code> schemas validate the request and failures answer 400 as
            problem details. On the way out, a <code>schema.response</code> cuts fields it does not declare (
            <code>'strip'</code>, the default of <code>createApp({'{ response }'})</code>; <code>'validate'</code> also
            runs the schema) and <code>secret</code> fields, in returned objects and <code>ctx.json</code> (a hand-built{' '}
            <code>Response</code> is sent as is). The generator emits one OpenAPI response per
            status declared in <code>schema.response</code>, converted with the <code>schemaConverter</code> (204 has
            no body); an explicit 400 replaces the default validation error, and without a declared 2xx status the
            default 200 is kept. The typed client reads the 200 (or 201) schema output, so <code>result.data</code> has
            the same type.
          </>
        }
        pt={
          <>
            O <code>schema</code> da rota é a fonte única. Em runtime, os schemas de <code>body</code>,{' '}
            <code>query</code>, <code>params</code> e <code>headers</code> validam a requisição e falhas respondem 400
            como problem details. Na saída, um <code>schema.response</code> remove os campos que não declara (
            <code>'strip'</code>, padrão do <code>createApp({'{ response }'})</code>; <code>'validate'</code> também
            roda o schema) e os campos <code>secret</code>, nos objetos devolvidos e no <code>ctx.json</code> (uma{' '}
            <code>Response</code> montada à mão segue como está). O gerador emite uma resposta OpenAPI por status
            declarado em <code>schema.response</code>, convertida pelo <code>schemaConverter</code> (204 não tem
            corpo); um 400 explícito substitui o erro de validação padrão, e sem status 2xx declarado o 200 padrão é
            mantido. O cliente tipado lê a saída do schema 200 (ou 201), então <code>result.data</code> tem o mesmo
            tipo.
          </>
        }
      />
      <CodeBlock code={contract} label="contract.ts" />

      <h2>
        <T en="Contract drift" pt="Drift de contrato" />
      </h2>
      <P
        en={
          <>
            <code>tupik contract</code> (also the <code>tupik-contract</code> bin) snapshots the runtime contract of a
            built app and diffs it against a baseline. A removed route, a removed response status, a newly required
            request schema or body field, or a route that now asks for more access fails CI as <code>breaking</code>. A
            new 4xx/5xx status or a new sensitive field in a response is a <code>WARNING</code>. The snapshot records
            routes, methods, declared statuses, which request schemas exist, the access kind and auth level, data
            classes and, for schemas with a JSON Schema, fields, required fields, types and enum values. Limits such as{' '}
            <code>maxLength</code> are not compared. Opening a route breaks no client, so a protection that got weaker (looser
            access, a field without its data class, a schema or rate limit that is gone) has its own{' '}
            <code>WEAKENED</code> lines, and <code>--fail-on-weakening</code> makes them fail CI.
          </>
        }
        pt={
          <>
            O <code>tupik contract</code> (e o bin <code>tupik-contract</code>) grava um snapshot do contrato em runtime
            de um app já compilado e compara com uma baseline. Rota removida, status de resposta removido, schema ou
            campo obrigatório novo na requisição, ou rota que passou a exigir mais acesso falham o CI como{' '}
            <code>breaking</code>. Um novo status 4xx/5xx ou um novo campo sensível na resposta sai como{' '}
            <code>WARNING</code>. O snapshot grava rotas, métodos, status declarados, quais schemas de requisição
            existem, o tipo de acesso e o nível de auth, classes de dados e, nos schemas com
            JSON Schema, campos, campos obrigatórios, tipos e valores de enum. Limites como <code>maxLength</code> não
            são comparados. Abrir uma rota não
            quebra cliente, então uma proteção que enfraqueceu (acesso mais aberto, campo sem a classe de dado, schema
            ou rate limit removido) sai em linhas <code>WEAKENED</code> próprias, e{' '}
            <code>--fail-on-weakening</code> faz o CI falhar.
          </>
        }
      />
      <CodeBlock code={contractCli} label="terminal" />
    </>
  );
}
