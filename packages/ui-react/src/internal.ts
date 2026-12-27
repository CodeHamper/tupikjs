import { useEffect, useLayoutEffect, useRef } from 'react';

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
