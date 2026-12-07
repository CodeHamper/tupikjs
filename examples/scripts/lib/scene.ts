import type { Step } from './step.js';

export interface Actor {
  readonly kind: 'browser' | 'plain';
  readonly vars: Map<string, string>;
  send(request: Request, options: { readonly csrf: boolean }): Promise<Response>;
}

export interface SceneRuntime {
  readonly actors: Readonly<Record<string, Actor>>;
  readonly steps: readonly Step[];
}

export interface Scene {
  readonly name: string;
  /** App module loaded by `tupik audit`, as written in the example's package.json. */
  readonly module: string;
  readonly baseUrl: string;
  /** One line printed above the requests, for wiring the reader cannot see. */
  readonly note?: string;
  readonly load: () => Promise<SceneRuntime>;
}

export function plainActor(dispatch: (request: Request) => Promise<Response>): Actor {
  return { kind: 'plain', vars: new Map(), send: (request) => dispatch(request) };
}

export function variableOf(actor: Actor, name: string): string {
  const value = actor.vars.get(name);
  if (value === undefined) throw new Error(`missing captured variable $${name}`);
  return value;
}
