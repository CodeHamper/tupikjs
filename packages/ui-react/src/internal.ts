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
