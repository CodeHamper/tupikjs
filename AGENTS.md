# AGENTS.md — Specification & Autonomous Execution Blueprint: @tupik/*

> **Blueprint histórico (era 1.0, Steps 1 a 11).** Este texto é o plano original de execução e não acompanha as
> versões atuais. Números de benchmark, contratos de tipo, metas e domínios abaixo podem estar desatualizados: a
> fonte é o código (`packages/*/src`), o [`README.md`](README.md) e o [`CHANGELOG.md`](CHANGELOG.md). O site oficial
> é tupik.org.

Este documento define a especificação técnica completa, arquitetura de software, contratos de tipo e roteiro de execução atômico para o desenvolvimento do framework web **Tupik** (`@tupik/*`).

## 1. Contexto & Objetivo para o Agente
Você atuará como Engenheiro de Software Principal de Runtimes e Metaprogramação TypeScript. Sua tarefa é estruturar, implementar, testar e otimizar o monorepo do framework **Tupik** (`@tupik/*`).

### Restrições Invioláveis de Arquitetura & Código
1. **Zero Dependências Externas no Core**: O pacote `@tupik/core` DEVE ter `0` dependencies no `package.json`.
2. **Proibição Absoluta de Decorators e Reflection**: NÃO utilize decorators ou `reflect-metadata`. Todo o roteamento e injeção de contexto devem ser declarativos via construtores fluentes e inferência pura de tipos TypeScript.
3. **TypeScript Estrito Extremo**:
   - TypeScript `^5.4.0`.
   - Modos obrigatórios: `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`.
   - Proibido o uso de `any` ou `as unknown as T` sem justificativa formal em comentário.
4. **Arquitetura ESM-First Completa**: Native ESM (`"type": "module"`), Dual-Build (ESM + DTS) via `unbuild` ou `tsdown`, subpath exports explícitos.
5. **Agnostismo de Transport**: `@tupik/core` não pode importar módulos nativos do Node.js (`node:http`, `node:fs`, etc.).
6. **Publicação npm Scoped (`@tupik/*`)**: Todos os pacotes `@tupik/*` devem possuir `"publishConfig": { "access": "public" }` e suporte a versionamento via Changesets.

7. **Nenhuma regra é afrouxada para passar**: não troque uma regra de `access`, não remova classe de dado, schema, teste de segurança ou piso de cobertura, nem regrave `contract/baseline.json`, só para o CI ficar verde. Se não der para corrigir a causa, diga qual checagem ficou aberta e por quê.
8. **Toda checagem nova é testada quebrando de propósito**: plante o defeito e confirme que a ferramenta recusa. A tabela defeito × ferramenta fica em `packages/testing/src/__tests__/planted-defects.test.ts`.

### Metas Mensuráveis de Aceitação
| Métrica | Limite Tolerado | Método de Verificação |
| :--- | :--- | :--- |
| **Tamanho do Bundle (`@tupik/core`)** | `<= 18 KB` (Minified + Gzip) | `pnpm --filter @tupik/core build` |
| **Latência do Roteador (Radix Tree)** | `< 150 ns` por rota estática / paramétrica | `pnpm bench` |
| **Throughput Node.js HTTP** | `>= 90%` do `node:http` puro na mesma máquina (GET JSON); meta relativa porque req/s absoluto depende do hardware | `pnpm --filter benchmarks bench` (`node.bench.ts`: os dois servidores na mesma execução, rodadas alternadas) |
| **Cobertura de Testes** | `>= 95%` em todos os pacotes publicáveis | `pnpm test:coverage` |
| **Alocação Node Fast-Path** | Zero alocação de `Request` nativo quando em fast-path | `node --trace-gc` |

---

## 2. Contratos de Interfaces & Tipos Públicos

### `@tupik/core` (`packages/core/src/types.ts`)
```typescript
export type HTTPMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

export interface StandardSchemaV1<Input = unknown, Output = unknown> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) => Promise<StandardSchemaV1.Result<Output>> | StandardSchemaV1.Result<Output>;
  };
}

export namespace StandardSchemaV1 {
  export type Result<Output> = Success<Output> | Failure;
  export interface Success<Output> { readonly value: Output; readonly issues?: undefined; }
  export interface Issue { readonly message: string; readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>; }
  export interface Failure { readonly issues: ReadonlyArray<Issue>; }
}

export interface RouteSchema {
  body?: StandardSchemaV1;
  query?: StandardSchemaV1;
  params?: StandardSchemaV1;
  headers?: StandardSchemaV1;
  response?: Record<number, StandardSchemaV1>;
}

export interface TupikContext<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends { body?: unknown; query?: unknown; params?: unknown; headers?: unknown } = Record<string, unknown>
> {
  req: Request;
  resHeaders: Headers;
  status: (code: number) => TupikContext<TDeps, TInput>;
  header: (name: string, value: string) => TupikContext<TDeps, TInput>;
  json: (data: unknown) => Response;
  text: (data: string) => Response;
  html: (data: string) => Response;
  stream: (readable: ReadableStream) => Response;
  deps: TDeps;
  body: TInput['body'];
  query: TInput['query'];
  params: TInput['params'];
  headers: TInput['headers'];
  rawStore: Map<string, unknown>;
}

export type InferOutput<T extends StandardSchemaV1> = T extends StandardSchemaV1<unknown, infer O> ? O : never;

export type Handler<TDeps extends Record<string, unknown>, TSchema extends RouteSchema> = (
  ctx: TupikContext<
    TDeps,
    {
      body: TSchema['body'] extends StandardSchemaV1 ? InferOutput<TSchema['body']> : unknown;
      query: TSchema['query'] extends StandardSchemaV1 ? InferOutput<TSchema['query']> : Record<string, string | string[]>;
      params: TSchema['params'] extends StandardSchemaV1 ? InferOutput<TSchema['params']> : Record<string, string>;
      headers: TSchema['headers'] extends StandardSchemaV1 ? InferOutput<TSchema['headers']> : Record<string, string>;
    }
  >
) => Promise<Response | object | string | void> | Response | object | string | void;

export type MiddlewareHandler<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
  next: () => Promise<Response | void>
) => Promise<Response | void>;

export interface RouteContract<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  method: HTTPMethod;
  path: string;
  schema?: RouteSchema;
  middlewares: MiddlewareHandler<TDeps>[];
  handler: Handler<TDeps, RouteSchema>;
}

export interface CompiledRoute {
  method: HTTPMethod;
  path: string;
  pipeline: (ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>) => Promise<Response>;
  schema?: RouteSchema;
}
```

---

## 3. Ordem Sequencial de Execução (Steps 1 a 11)
1. **Step 1**: Scaffold do Monorepo, TSConfig & Tooling Setup -> `pnpm install && pnpm typecheck`
2. **Step 2**: Algoritmo Radix Tree Zero-Allocation & Matcher (`packages/core/src/router/*`) -> `pnpm --filter @tupik/core test radix.test.ts`
3. **Step 3**: Contexto Unificado & Pipeline Fluente de Middleware (`context.ts`, `lifecycle.ts`, `module.ts`) -> `pnpm --filter @tupik/core test pipeline.test.ts`
4. **Step 4**: `@tupik/schema` & Integração com Standard Schema V1 -> `pnpm --filter @tupik/schema test`
5. **Step 5**: Core App Engine & Modularidade Híbrida (`createModule` / `createApp`) -> `pnpm --filter @tupik/core test app.test.ts`
6. **Step 6**: Driver HTTP Nativo para Node.js (`@tupik/node` com Fast-Path Zero-Copy) -> `pnpm --filter @tupik/node test`
7. **Step 7**: Drivers de Borda e Runtimes Modernos (`@tupik/edge` & `@tupik/bun`) -> `pnpm --filter @tupik/edge test && pnpm --filter @tupik/bun test`
8. **Step 8**: Cliente RPC Tipo-Seguro Imutável com SSE & WebSockets (`@tupik/client`) -> `pnpm --filter @tupik/client test`
9. **Step 9**: Gerador Automático de Especificação OpenAPI 3.1 (`@tupik/openapi`) -> `pnpm --filter @tupik/openapi test`
10. **Step 10**: Suíte de Benchmarks, Validação de Tamanho & CI Pipeline -> `pnpm typecheck && pnpm test:coverage && pnpm bench`
11. **Step 11**: Projeto Web Oficial (`apps/docs` com Tupik Pages + Preact em estética terminal monospace `#0a0f1c`/`#121316` e acentos `#0176d3`/`#165a84`) e CLI `packages/create-tupik` (`pnpm create tupik`).

---

## 4. Projeto Web Oficial, Marca "Tupik", npm & Pontos Críticos
- **Etimologia**: Junção (*portmanteau*) de **Tupã** (trovão em Tupi-Guarani) + **Quick / Tick** (execução em microssegundos).
- **SEO & Desambiguação Semântica**: Como "tupik" também significa tenda inuíte e "beco sem saída" em russo (*тупик*), ancorar metadados em `Tupik TypeScript framework`, `Tupik HTTP router`, `@tupik/core`.
- **Domínios & Handles**: Registrar `tupik.dev` / `tupikjs.org` / `tupik.run`, organização `@tupik` no npm (`@tupik/core`, `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/openapi`, `@tupik/infra`, `create-tupik` e pacote raiz `tupik`), `github.com/tupikjs`, licença **MIT**.
- **Publicação & Versionamento no npm**: Monorepo único com Changesets (`@changesets/cli`) e `"publishConfig": { "access": "public" }` em todos os pacotes scoped, com Trusted Publishing (OIDC) no GitHub Actions.

---

## 5. Prompt Mestre para Iniciar no OpenCode
```text
Você é o Engenheiro de Software Principal responsável pela implementação do framework web ultrarrápido Tupik (`@tupik/*`).

Sua tarefa é executar passo a passo, rigorosamente, a especificação técnica definida no arquivo `AGENTS.md`.

### Regras Absolutas de Operação:
1. Siga exatamente a ordem de execução sequencial do Step 1 ao Step 11.
2. NENHUMA dependência externa é permitida no pacote `@tupik/core`.
3. PROIBIDO o uso de decorators ou reflect-metadata. Utilize metaprogramação puramente inferida via TypeScript 5.4+.
4. Ao final de CADA STEP, execute o comando de verificação exato indicado. Se o comando falhar (código diferente de 0 ou testes quebrados), corrija o código imediatamente e rode o teste novamente até passar antes de prosseguir para o próximo Step.
5. Mantenha os limites de tamanho de bundle do `@tupik/core` <= 18 KB min+gzip e baixa latência de execução no Roteador Radix (< 150 ns).
6. No Step 11, crie a aplicação web oficial `apps/docs` (usando Tupik Pages + Preact) e a ferramenta CLI `packages/create-tupik` (`pnpm create tupik`).

Inicie imediatamente executando o **Step 1** e validando o workspace.
```
