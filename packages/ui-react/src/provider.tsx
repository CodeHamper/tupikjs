import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { useTupikUiScripts, type TupikUiStatus } from './scripts.js';

const Status = createContext<TupikUiStatus>({ ready: false, error: null });

export interface TupikUiProviderProps {
  /** Loads the script of the data table too. Leave it out when only some pages have a table: `DataTable` loads it there. */
  readonly data?: boolean | undefined;
  readonly children?: ReactNode;
}

/**
 * Loads `@tupik/ui/js` when it mounts. Put it once, in the root layout, around the application: markup that relies on the
 * script (`data-open`, `data-menu`, `data-theme-toggle`) then works on every page. It adds no element of its own.
 */
export function TupikUiProvider({ data = false, children }: TupikUiProviderProps): ReactElement {
  const { ready, error } = useTupikUiScripts({ data });
  const value = useMemo(() => ({ ready, error }), [ready, error]);
  return <Status.Provider value={value}>{children}</Status.Provider>;
}

/** Whether the scripts of the nearest `TupikUiProvider` are ready, and why not if one failed. */
export function useTupikUiStatus(): TupikUiStatus {
  return useContext(Status);
}
