// Kept apart from `consent.ts`, which needs the renderer for its escape: the client entry exports this file alone.

/** `localStorage` key of the visitor's choice. The inline code of `consentGate` reads the same one. */
export const CONSENT_KEY = 'tupik-consent';

/** The choice of a visitor: every category, none, or a boolean per category (one that is missing is not granted). */
export type ConsentChoice = Readonly<Record<string, boolean>> | 'all' | 'none';

/** An object, not an array, whose values are all booleans: the rule the gate applies too. */
function isCategories(value: unknown): value is Record<string, boolean> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((granted) => typeof granted === 'boolean');
}

/**
 * The stored choice, or `null` when there is none, when it is not one `writeConsent` accepts, or when the storage is
 * not available (blocked by the browser, or on the server). In every `null` case the gate loads nothing.
 */
export function readConsent(): Record<string, boolean> | 'all' | 'none' | null {
  try {
    const text = localStorage.getItem(CONSENT_KEY);
    if (text === null || text === 'all' || text === 'none') return text;
    const value: unknown = JSON.parse(text);
    return isCategories(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Stores the choice under the key and in the format the gate reads. A string is trimmed and lowercased first. Anything
 * but `'all'`, `'none'` or a plain object of booleans throws a `TypeError` and leaves the stored choice as it was. The
 * error of a blocked or full storage is not hidden: a refusal that was not stored must not look stored.
 *
 * It only stores: dispatch `tk:consent` to load the scripts of the current page.
 */
export function writeConsent(choice: ConsentChoice): void {
  const value: unknown = typeof choice === 'string' ? choice.trim().toLowerCase() : choice;
  if (value === 'all' || value === 'none') {
    localStorage.setItem(CONSENT_KEY, value);
    return;
  }
  // A Map or a class instance has no own entries to check, so it would be stored as an empty choice.
  const plain = isCategories(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value) as object | null);
  if (!plain) throw new TypeError("pages: writeConsent takes 'all', 'none' or an object with a boolean per category");
  localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
}
