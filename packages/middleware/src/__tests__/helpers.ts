import { createApp, createModule } from '@tupik/core';
import type { HandlerResult, MiddlewareHandler, TupikApp, TupikContext } from '@tupik/core';

export type Middleware = MiddlewareHandler<Record<string, unknown>>;
type Ctx = TupikContext<Record<string, unknown>, Record<string, unknown>>;
type TestHandler = (ctx: Ctx) => HandlerResult | Promise<HandlerResult>;

export interface Harness {
  app: TupikApp<Record<string, unknown>>;
  calls: () => number;
}

/** App with one module using `middleware`; `GET|POST|OPTIONS /` count handler calls. */
export function harness(middleware: Middleware, handler: TestHandler = () => ({ ok: true })): Harness {
  let count = 0;
  const run = (ctx: Ctx): HandlerResult | Promise<HandlerResult> => {
    count += 1;
    return handler(ctx);
  };
  const module = createModule('', { access: 'public' })
    .use(middleware)
    .get('/', { handler: run })
    .post('/', { handler: run })
    .options('/', { handler: run });
  const app = createApp();
  app.register(module);
  return { app, calls: () => count };
}

export function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}
