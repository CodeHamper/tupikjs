import { useEffect, useSyncExternalStore } from 'react';
import type { FormErrors } from './form-errors.js';

/** What `@tupik/ui/js` puts in `window.TupikUI`. */
export interface TupikUiApi {
  /** Marks the fields of `errors`, links each message to its field and moves the focus. Replaces the errors of the previous call. */
  setErrors(form: HTMLFormElement, errors?: FormErrors | null): void;
  /** Takes out everything the last `setErrors` of this form put in. */
  clearErrors(form: HTMLFormElement): void;
}

/** Which scripts to load. */
export interface TupikUiScripts {
  /** `@tupik/ui/js`: modals, menus, tabs, toasts, form errors, theme and the special fields. On by default. */
  readonly base?: boolean | undefined;
  /** `@tupik/ui/js/data`: the data table. Off by default; `DataTable` asks for it on its own. */
  readonly data?: boolean | undefined;
}

/** Where the scripts are. */
export interface TupikUiStatus {
  /** Every script that was asked for has run. Always `false` on the server and in the first render. */
  readonly ready: boolean;
  /** Why a script that was asked for did not load; the base one first. The next component that asks for it tries again. */
  readonly error: Error | null;
}

type ScriptName = 'base' | 'data';
type Loads = Partial<Record<ScriptName, Promise<void>>>;
interface Snapshot {
  readonly base: boolean;
  readonly data: boolean;
  /** One for each script: the success of one says nothing about the other. */
  readonly errors: Readonly<Record<ScriptName, Error | null>>;
}

// On the global object, so two copies of this module (two bundles, a hot reload) still load each script once.
const LOADS: unique symbol = Symbol.for('@tupik/ui-react.loads');
const scope = globalThis as typeof globalThis & { [LOADS]?: Loads };

const SERVER: Snapshot = { base: false, data: false, errors: { base: null, data: null } };
let snapshot = SERVER;
const listeners = new Set<() => void>();

const publish = (change: Partial<Snapshot>): void => {
  snapshot = { ...snapshot, ...change };
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = (): Snapshot => snapshot;
const readOnServer = (): Snapshot => SERVER;

/** `window.TupikUI`, or `null` before `@tupik/ui/js` runs. Browser only. */
export const currentApi = (): TupikUiApi | null => (window as Window & { TupikUI?: TupikUiApi }).TupikUI ?? null;

// How each script shows that it already ran, whoever loaded it.
const present: Record<ScriptName, () => boolean> = {
  base: () => currentApi() !== null,
  data: () => (document as Document & { tkData?: boolean }).tkData === true,
};
const load: Record<ScriptName, () => Promise<unknown>> = {
  base: () => import('@tupik/ui/js'),
  data: () => import('@tupik/ui/js/data'),
};

function ask(name: ScriptName): Promise<void> {
  if (typeof document === 'undefined') return Promise.reject(new Error('@tupik/ui-react: the scripts load only in the browser'));
  const loads = (scope[LOADS] ??= {});
  const running = (loads[name] ??= present[name]() ? Promise.resolve() : load[name]().then(() => undefined));
  return running.then(
    () => {
      if (!snapshot[name]) publish({ [name]: true, errors: { ...snapshot.errors, [name]: null } });
    },
    (reason: unknown) => {
      if (loads[name] === running) delete loads[name];
      const error = reason instanceof Error ? reason : new Error(String(reason));
      publish({ errors: { ...snapshot.errors, [name]: error } });
      throw error;
    },
  );
}

/** Loads `@tupik/ui/js` once and answers its API. Uses the one that is already on the page, if any. Browser only. */
export async function loadTupikUi(): Promise<TupikUiApi> {
  await ask('base');
  const api = currentApi();
  if (!api) throw new Error('@tupik/ui-react: window.TupikUI is missing after @tupik/ui/js ran');
  return api;
}

/** Loads `@tupik/ui/js/data`, the script of the data table, once. Browser only. */
export function loadTupikUiData(): Promise<void> {
  return ask('data');
}

/**
 * Loads the scripts of `@tupik/ui` after the first commit and says when they are ready. Any number of components may ask:
 * each script runs once per page, under `StrictMode` too.
 */
export function useTupikUiScripts({ base = true, data = false }: TupikUiScripts = {}): TupikUiStatus {
  const state = useSyncExternalStore(subscribe, read, readOnServer);
  useEffect(() => {
    // A failure is in the snapshot, for whoever renders it.
    const ignore = (): void => undefined;
    if (base) ask('base').catch(ignore);
    if (data) ask('data').catch(ignore);
  }, [base, data]);
  return {
    ready: (!base || state.base) && (!data || state.data),
    error: (base ? state.errors.base : null) ?? (data ? state.errors.data : null),
  };
}

/** `window.TupikUI`, or `null` until `@tupik/ui/js` is ready; the component renders again then. Loads the script if nobody did. */
export function useTupikUI(): TupikUiApi | null {
  return useTupikUiScripts().ready ? currentApi() : null;
}
