import { useEffect } from 'react';
import { useLatest, type ElementRef } from './internal.js';

/** The tones of `.toast-<tone>`. */
export type ToastTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export interface ToastDetail {
  readonly message: string;
  readonly tone?: ToastTone | undefined;
  readonly timeoutMs?: number | undefined;
}

export type SortDirection = 'ascending' | 'descending' | 'none';

export interface SortDetail {
  /** The `key` of the column, or the `data-sort` of the button in a table of your own. */
  readonly column: string;
  /** `none` is the original order. */
  readonly direction: SortDirection;
}

export interface SelectionDetail {
  /** The keys of the selected rows that are in the table now. */
  readonly keys: readonly string[];
}

export interface PageDetail {
  readonly page: number;
}

/** The custom events of `@tupik/ui` and their `detail`. */
export interface TupikEventMap {
  'tk:toast': ToastDetail;
  'tk:copy': { readonly text: string };
  'tk:otp-complete': { readonly value: string };
  'tk:tags': { readonly values: readonly string[] };
  'tk:files-rejected': { readonly names: readonly string[] };
  'tk:command': { readonly value: string; readonly item: HTMLElement };
  'tk:tree-select': { readonly value: string };
  'tk:tree-toggle': { readonly value: string; readonly expanded: boolean };
  'tk:resize': { readonly value: number };
  'tupik:sort': SortDetail;
  'tupik:selection': SelectionDetail;
  'tupik:page': PageDetail;
}

export type TupikEventName = keyof TupikEventMap;

export interface TupikEventOptions {
  /** Only events from this element or from inside it. Without it, the ones of the whole page. */
  readonly target?: ElementRef<Element> | undefined;
}

/**
 * Listens to a custom event of `@tupik/ui` on the document, with a typed `detail`. The listener goes away with the
 * component, and a new `handler` in each render does not subscribe again.
 */
export function useTupikEvent<TName extends TupikEventName>(
  name: TName,
  handler: (detail: TupikEventMap[TName], event: CustomEvent<TupikEventMap[TName]>) => void,
  { target }: TupikEventOptions = {},
): void {
  const latest = useLatest({ handler, target });
  useEffect(() => {
    const listen = (raw: Event): void => {
      const event = raw as CustomEvent<TupikEventMap[TName]>;
      const { handler: call, target: within } = latest.current;
      if (within && !within.current?.contains(event.target as Node)) return;
      call(event.detail, event);
    };
    document.addEventListener(name, listen);
    return () => document.removeEventListener(name, listen);
  }, [name, latest]);
}
