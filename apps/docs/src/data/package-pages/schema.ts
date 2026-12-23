import { l } from '../i18n';
import type { PackageLanding } from './types';
import { SIZES, kilobytes, measuredOn } from '../tupik-measurements';

const usage = `import { compileSerializer, isStandardSchema, validateSchema } from '@tupik/schema';
import type { StandardSchemaV1 } from '@tupik/schema';

// any Standard Schema v1 object works: Zod, Valibot, ArkType or hand-written
const positive: StandardSchemaV1<unknown, number> = {
  '~standard': {
    version: 1,
    vendor: 'example',
    validate: (value: unknown) =>
      typeof value === 'number' && value > 0 ? { value } : { issues: [{ message: 'must be a positive number' }] },
  },
};

isStandardSchema(positive); // true
await validateSchema(positive, 3); // { success: true, value: 3 }
await validateSchema(positive, -1, { pointer: '/body' });
// { success: false, issues: [{ pointer: '/body', message: 'must be a positive number' }] }

// a serializer compiled once for a known shape
const toJson = compileSerializer({
  type: 'object',
  properties: { id: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } } },
});
toJson({ id: '7', tags: ['a'] }); // '{"id":"7","tags":["a"]}'`;

export const schema: PackageLanding = {
  slug: 'schema',
  name: '@tupik/schema',
  icon: 'check-circle',
  tagline: l('Standard Schema validation with RFC 9457 errors. Bring your own validator.', 'Validação Standard Schema com erros RFC 9457. Use o validador que preferir.'),
  title: l('Validate with any library, ', 'Valide com qualquer biblioteca, '),
  accent: l('answer one way.', 'responda de um jeito só.'),
  lead: l(
    'Route input is checked by any Standard Schema v1 library. Failures become application/problem+json responses, and JSON serializers are compiled for a known shape. No validator is bundled.',
    'A entrada da rota é conferida por qualquer biblioteca Standard Schema v1. As falhas viram respostas application/problem+json, e os serializadores JSON são compilados para um formato conhecido. Nenhum validador vem junto.',
  ),
  description: l(
    'Standard Schema v1 for Tupik: validate body, query, params and headers with Zod, Valibot or ArkType, RFC 9457 problem details and a compiled JSON serializer.',
    'Standard Schema v1 no Tupik: valide body, query, params e headers com Zod, Valibot ou ArkType, problem details da RFC 9457 e um serializador JSON compilado.',
  ),
  install: 'npm i @tupik/schema',
  docs: { label: l('Read the schema docs', 'Ler a documentação'), href: '/docs/schema/' },
  facts: [
    { value: l('0', '0'), label: l('validators bundled', 'validadores embutidos') },
    { value: l('13', '13'), label: l('runtime exports', 'exports de runtime') },
    { value: l('3', '3'), label: l('precompiled adapters: Ajv, TypeBox, Typia', 'adaptadores pré-compilados: Ajv, TypeBox, Typia') },
    {
      value: kilobytes(SIZES.schemaGzip),
      label: l('the whole build, gzipped', 'o build inteiro, com gzip'),
      condition: l(`dist/index.mjs · gzip · ${measuredOn}`, `dist/index.mjs · gzip · ${measuredOn}`),
    },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Validation without lock-in', 'Validação sem ficar preso'),
      lead: l('The contract is Standard Schema v1, so switching libraries does not touch your routes.', 'O contrato é o Standard Schema v1, então trocar de biblioteca não mexe nas suas rotas.'),
    },
    items: [
      {
        id: 'standard',
        icon: 'link',
        wide: true,
        title: l('Any Standard Schema library', 'Qualquer biblioteca Standard Schema'),
        text: l(
          'Zod, Valibot, ArkType and every other compliant library plug in as they are. `isStandardSchema` checks the shape, so nothing is wrapped by hand.',
          'Zod, Valibot, ArkType e qualquer outra biblioteca compatível entram como estão. O `isStandardSchema` confere o formato, então nada precisa de adaptador manual.',
        ),
      },
      {
        id: 'route',
        icon: 'list',
        title: l('The whole route at once', 'A rota inteira de uma vez'),
        text: l('`validateRoute` and `parseRoute` check body, query, params and headers in one call.', '`validateRoute` e `parseRoute` conferem body, query, params e headers numa chamada só.'),
      },
      {
        id: 'pointer',
        icon: 'map-pin',
        title: l('Errors that point at the field', 'Erros que apontam o campo'),
        text: l('Every issue carries a JSON Pointer, like `/body/email`, so clients know where to show it.', 'Cada problema traz um JSON Pointer, como `/body/email`, para o cliente saber onde mostrar.'),
      },
      {
        id: 'problem',
        icon: 'file-text',
        title: l('RFC 9457 responses', 'Respostas RFC 9457'),
        text: l('`toProblemDetails` and `problemResponse` turn a `ValidationError` into `application/problem+json`.', '`toProblemDetails` e `problemResponse` convertem um `ValidationError` em `application/problem+json`.'),
      },
      {
        id: 'sync',
        icon: 'zap',
        title: l('Precompiled, synchronous', 'Pré-compilado e síncrono'),
        text: l('`fromAjv`, `fromTypeBox` and `fromTypia` wrap compiled validators as synchronous schemas: no `await` in the engine.', '`fromAjv`, `fromTypeBox` e `fromTypia` envolvem validadores compilados como schemas síncronos: o motor não usa `await`.'),
      },
      {
        id: 'serializer',
        icon: 'code',
        title: l('Compiled serializer', 'Serializador compilado'),
        text: l('`compileSerializer(shape)` resolves keys and property access once, then follows `JSON.stringify` rules.', '`compileSerializer(shape)` resolve as chaves e os acessos às propriedades uma vez, e depois segue as regras do `JSON.stringify`.'),
      },
      {
        id: 'async',
        icon: 'refresh',
        wide: true,
        title: l('Sync and async in one result', 'Síncrono e assíncrono num resultado só'),
        text: l(
          '`validateSchema` normalizes both kinds of validator to `{ success, value }` or `{ success, issues }`, so handlers never branch on the library.',
          'O `validateSchema` normaliza os dois tipos de validador para `{ success, value }` ou `{ success, issues }`, então o handler nunca depende da biblioteca.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('One schema, one result', 'Um schema, um resultado'),
      lead: l('A hand-written schema keeps the sample free of dependencies. Zod or Valibot work the same way.', 'Um schema escrito à mão deixa o exemplo sem dependências. Zod ou Valibot funcionam do mesmo jeito.'),
    },
    points: [
      l('`isValidationError` tells a validation failure from any other error.', '`isValidationError` separa uma falha de validação de qualquer outro erro.'),
      l('`VALIDATION_PROBLEM_TYPE` is the `type` URI every validation problem carries.', '`VALIDATION_PROBLEM_TYPE` é a URI de `type` que todo problema de validação carrega.'),
      l('Values `JSON.stringify` would drop are dropped by the compiled serializer too.', 'O serializador compilado também descarta os valores que o `JSON.stringify` descartaria.'),
    ],
    code: usage,
    label: 'validate.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('What the route layer adds', 'O que a camada de rota acrescenta'),
    },
    columns: ['@tupik/schema', 'Validator alone', 'Hand-written checks'],
    rows: [
      { feature: l('Swap the validator library', 'Trocar a biblioteca de validação'), cells: [true, false, l('rewrite', 'reescrever')] },
      { feature: l('RFC 9457 error body', 'Corpo de erro RFC 9457'), cells: [true, false, l('by hand', 'à mão')] },
      { feature: l('JSON Pointer per issue', 'JSON Pointer por problema'), cells: [true, l('own format', 'formato próprio'), false] },
      { feature: l('Body, query, params and headers in one call', 'Body, query, params e headers numa chamada'), cells: [true, false, false] },
    ],
  },
  cta: {
    title: l('Keep your validator, standardize the errors', 'Mantenha o validador, padronize os erros'),
    lead: l('Install it next to the core and pass your schema to the route.', 'Instale junto do core e passe o seu schema para a rota.'),
  },
};
