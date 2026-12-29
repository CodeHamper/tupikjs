import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ForwardedRef } from 'react';

/** A React ref, as both React 18 and 19 type it. */
export interface ElementRef<T> {
  readonly current: T | null;
}

/** `useLayoutEffect` in the browser. On the server React 18 warns about it, and no effect runs there anyway. */
export const useBrowserLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** The value of the last commit, for listeners that outlive a render. */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useBrowserLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Calls `restore` after the browser resets the form of the field. The event is heard on the document so that it arrives
 * before the browser changes the fields, and the answer waits for a task, once the reset has happened. A listener that
 * stopped the event leaves the form as it is. Works the same with React and with `preact/compat`, which does not put
 * controlled values back by itself.
 */
export function useFormReset(ref: { readonly current: HTMLInputElement | null }, restore: () => void, cancel?: (() => void) | undefined): void {
  const latest = useLatest(restore);
  const stop = useLatest(cancel);
  useEffect(() => {
    const reset = (event: Event): void => {
      if (!ref.current || event.target !== ref.current.form) return;
      // A listener later in the dispatch may still stop the reset.
      queueMicrotask(() => {
        if (!event.defaultPrevented && ref.current) stop.current?.();
      });
      // The browser resets the fields after the event, unless a listener stops it.
      setTimeout(() => {
        if (!event.defaultPrevented && ref.current) latest.current();
      });
    };
    document.addEventListener('reset', reset, true);
    return () => document.removeEventListener('reset', reset, true);
  }, [ref, latest, stop]);
}

/** Joins the class names that are there. */
export const classes = (...names: readonly (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');

/** The value of a component that works both ways: the prop decides when it is there, and the state when it is not. */
export function useControlled<T>(prop: T | undefined, initial: T): readonly [T, (next: T) => void] {
  const [state, setState] = useState(initial);
  return [prop === undefined ? state : prop, setState];
}

/** One ref for the element, for the component and for the application that passed `ref`. It changes only with `ref`, so a callback is not called in every render. */
export function useSharedRef<T>(ref: ForwardedRef<T>): readonly [{ readonly current: T | null }, (element: T | null) => void] {
  const own = useRef<T | null>(null);
  const attach = useCallback(
    (element: T | null) => {
      own.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) ref.current = element;
    },
    [ref],
  );
  return [own, attach];
}

/** A key with Ctrl, Alt or Cmd is a shortcut of the browser or of the application. */
export const hasModifier = (event: { readonly altKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean }): boolean =>
  event.altKey || event.ctrlKey || event.metaKey;

/** Text for a search: no accents, no capitals. */
export const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
