import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ElementRef } from './internal.js';
import { currentApi, loadTupikUi, useTupikUiScripts } from './scripts.js';

/** The message of a field, or several. Nothing, or an empty text, is no error. */
export type FormErrorMessage = string | string[] | null | undefined;

/** Field name and message: an object, a `Map` or pairs. The name is the `name` attribute of the field. */
export type FormErrors = Readonly<Record<string, FormErrorMessage>> | Iterable<[string, FormErrorMessage]>;

export interface FormErrorsControls {
  /**
   * Shows the errors in the form and moves the focus to the `[data-error-summary]` or to the first invalid field.
   * Replaces the errors of the previous call. Waits for `@tupik/ui/js` if it is still loading.
   */
  readonly setErrors: (errors?: FormErrors | null) => void;
  /** Takes the errors out. */
  readonly clearErrors: () => void;
}

/** Shows validation errors in a form with `window.TupikUI`. The two functions keep their identity between renders. */
export function useFormErrors(form: ElementRef<HTMLFormElement>): FormErrorsControls {
  useTupikUiScripts();
  // Only the last call counts: a clear, or newer errors, cancels the ones that wait for the script.
  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);

  const run = useCallback(
    (errors: FormErrors | null | undefined, clear: boolean): void => {
      const mine = ++turn.current;
      const apply = (): void => {
        const api = currentApi();
        if (!api || !form.current || mine !== turn.current) return;
        if (clear) api.clearErrors(form.current);
        else api.setErrors(form.current, errors);
      };
      if (currentApi()) apply();
      // Without the script nothing was marked, so there is nothing to clear. A failure is in useTupikUiScripts().error.
      else if (!clear) loadTupikUi().then(apply, () => undefined);
    },
    [form],
  );
  return useMemo(() => ({ setErrors: (errors) => run(errors, false), clearErrors: () => run(null, true) }), [run]);
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

const texts = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).filter((item): item is string => typeof item === 'string' && item !== '');

/** The field an issue is about: `field`, `name`, `path` (text or segments) or `pointer` (`/body/email`, as Tupik answers). */
function fieldOf(issue: Readonly<Record<string, unknown>>): string {
  const { field, name, path, pointer } = issue;
  if (typeof pointer === 'string') {
    const parts = pointer.split('/').slice(1).map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
    if (/^(body|query|params|headers)$/.test(parts[0] ?? '')) parts.shift();
    return parts.join('.');
  }
  if (Array.isArray(path)) return path.map((part) => String(isRecord(part) ? part['key'] : part)).join('.');
  return [field, name, path].find((value) => typeof value === 'string') ?? '';
}

/**
 * Reads the errors of a refused request (400 or 422) from its JSON body, ready for `setErrors`. `errors` may be an object of
 * messages by field or a list of issues, `{ pointer | path | field | name, message }`. Answers `null` when the body has none,
 * so a failure of another kind is not taken for a valid form.
 *
 * Browser only: the module is `'use client'`, so a Server Action cannot call it. Return the body from the action and read it in
 * the component.
 */
export function formErrorsFrom(body: unknown): Record<string, string[]> | null {
  const errors = isRecord(body) ? body['errors'] : undefined;
  const found = new Map<string, string[]>();
  const add = (name: string, messages: string[]): void => {
    if (messages.length) found.set(name, [...(found.get(name) ?? []), ...messages]);
  };
  if (Array.isArray(errors)) for (const issue of errors) if (isRecord(issue)) add(fieldOf(issue), texts(issue['message']));
  if (isRecord(errors)) for (const [name, value] of Object.entries(errors)) add(name, texts(value));
  return found.size ? Object.fromEntries(found) : null;
}
