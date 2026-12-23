import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';

const routeCode = `import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders'; // «or any Standard Schema v1 library (Zod, Valibot, ArkType…)|ou qualquer lib Standard Schema v1 (Zod, Valibot, ArkType…)»

const users = createModule('/users').post('/', {
  access: 'public',
  schema: {
    body: s.object({ name: s.string({ min: 1 }) }),
    response: { 201: s.object({ name: s.string() }) },
  },
  handler: (ctx) => ctx.status(201).json({ name: ctx.body.name }),
});

export const app = createApp().register(users);`;

const problem = `HTTP/1.1 400 Bad Request
content-type: application/problem+json; charset=utf-8

{
  "type": "https://tupik.org/problems/validation-error",
  "title": "Validation failed",
  "status": 400,
  "code": "VALIDATION_ERROR",
  "detail": "The request contains 1 validation issue(s).",
  "errors": [{ "pointer": "/body/name", "message": "..." }]
}`;

const standalone = `import { validateSchema, problemResponse } from '@tupik/schema';

const result = await validateSchema(nameSchema, input);
if (!result.success) {
  return problemResponse(result.issues); // RFC 9457, status 400
}
console.log(result.value);`;

const serializer = `import { compileSerializer } from '@tupik/schema';

const toJson = compileSerializer({
  type: 'object',
  properties: {
    id: { type: 'number' },
    tags: { type: 'array', items: { type: 'string' } },
  },
});

toJson({ id: 1, tags: ['a'] }); // '{"id":1,"tags":["a"]}'`;

export default defineFrameworkDocPage({
  slug: 'schema',
  lead: l(
    'One contract: any Standard Schema v1 schema validates body, query, params and headers, and errors come out as RFC 9457.',
    'Um contrato só: qualquer schema Standard Schema v1 valida body, query, params e headers, e os erros saem em RFC 9457.',
  ),
  children: (
    <>
      <h2>
        <T en="Route validation" pt="Validação na rota" />
      </h2>
      <P
        en={
          <>
            Declare <code>schema</code> on the route; the app validates before the handler and the type of{' '}
            <code>ctx.body</code> is inferred from the schema. <code>@tupik/core</code> depends on no validation
            library.
          </>
        }
        pt={
          <>
            Declare <code>schema</code> na rota; o app valida antes do handler e o tipo de <code>ctx.body</code> é
            inferido do schema. O <code>@tupik/core</code> não depende de nenhuma biblioteca de validação.
          </>
        }
      />
      <P
        en={
          <>
            Without a <code>params</code> schema, <code>ctx.params</code> is a <code>Record&lt;string, string&gt;</code>.
            Declare one when you want a typed, validated id. A <code>response</code> schema cuts fields it does not
            declare (<code>createApp({'{ response }'})</code>: <code>'strip'</code> by default, <code>'validate'</code>{' '}
            or <code>'off'</code>). Data classes and the cut are explained in the{' '}
            <a href="/docs/security/">security model</a>.
          </>
        }
        pt={
          <>
            Sem schema de <code>params</code>, <code>ctx.params</code> é um <code>Record&lt;string, string&gt;</code>.
            Declare um quando quiser um id tipado e validado. Um schema de <code>response</code> remove os campos que
            ele não declara (<code>createApp({'{ response }'})</code>: <code>'strip'</code> por padrão,{' '}
            <code>'validate'</code> ou <code>'off'</code>). As classes de dados e o corte estão no{' '}
            <a href="/docs/security/">modelo de segurança</a>.
          </>
        }
      />
      <CodeBlock code={routeCode} label="users.ts" />

      <h2>
        <T en="RFC 9457 errors" pt="Erros RFC 9457" />
      </h2>
      <P
        en={<>Every invalid field is reported at once, with JSON Pointer paths.</>}
        pt={<>Todos os campos inválidos são reportados de uma vez, com caminhos em JSON Pointer.</>}
      />
      <CodeBlock code={problem} label="response" />

      <h2>
        <T en="Standalone validation" pt="Validação avulsa" />
      </h2>
      <P
        en={
          <>
            <code>validateSchema(schema, value)</code> accepts sync or async validators; <code>problemResponse</code>{' '}
            and <code>toProblemDetails</code> build the error document.
          </>
        }
        pt={
          <>
            <code>validateSchema(schema, valor)</code> aceita validadores síncronos ou assíncronos;{' '}
            <code>problemResponse</code> e <code>toProblemDetails</code> montam o documento de erro.
          </>
        }
      />
      <CodeBlock code={standalone} label="validate.ts" />

      <h2>
        <T en="Compiled serializer" pt="Serializer compilado" />
      </h2>
      <P
        en={
          <>
            Standard Schema describes validation, not structure; that is why <code>compileSerializer</code> takes an
            explicit shape and specializes property access once, with the same semantics as <code>JSON.stringify</code>.
          </>
        }
        pt={
          <>
            Standard Schema descreve validação, não estrutura; por isso <code>compileSerializer</code> recebe um shape
            explícito e especializa o acesso às propriedades uma vez, com a mesma semântica de{' '}
            <code>JSON.stringify</code>.
          </>
        }
      />
      <CodeBlock code={serializer} label="serializer.ts" />
    </>
  ),
});
