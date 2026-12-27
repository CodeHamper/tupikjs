/**
 * The color theme of the site. `<html data-theme>` holds `light`, `dark` or `auto`, and `auto` follows the system in CSS.
 * The visitor's choice is saved under the key `@tupik/ui` uses, so both read and write the same three values. They differ
 * on any other saved value: the head script ignores it, while `@tupik/ui/js` puts it on `<html>` as it is.
 */
export const THEME_KEY = 'tupik-theme';

/** For `htmlAttrs` in `createPages`: without a saved choice (or without JavaScript) the page follows the system. */
export const THEME_ATTRS = { 'data-theme': 'auto' };

/** Inline script for the global head: applies the saved theme before the first paint, so there is no flash. */
export const THEME_SCRIPT = `(function () {
  var saved = null;
  try { saved = localStorage.getItem('${THEME_KEY}'); } catch (error) { /* storage can be blocked */ }
  if (saved === 'light' || saved === 'dark' || saved === 'auto') document.documentElement.dataset.theme = saved;
})();`;

/**
 * Inline script for a site that loads neither `@tupik/ui/js` nor a toggle island: every `[data-theme-toggle]` button
 * switches the theme and saves the choice. Do not add it next to `@tupik/ui/js`, which handles the same buttons.
 */
export const THEME_TOGGLE_SCRIPT = `(function () {
  var root = document.documentElement;
  var system = matchMedia('(prefers-color-scheme: dark)');
  function isDark() {
    return root.dataset.theme === 'dark' || (root.dataset.theme === 'auto' && system.matches);
  }
  function sync() {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(isDark()));
    });
  }
  document.addEventListener('DOMContentLoaded', sync);
  system.addEventListener('change', sync);
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest || !target.closest('[data-theme-toggle]')) return;
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('${THEME_KEY}', next); } catch (error) { /* the choice lasts for this page */ }
    sync();
  });
})();`;

const systemTheme = (): MediaQueryList => matchMedia('(prefers-color-scheme: dark)');

/** Browser only: whether the page is dark now, by choice or by the system. */
export function isDark(): boolean {
  const theme = document.documentElement.dataset.theme;
  return theme === 'dark' || (theme === 'auto' && systemTheme().matches);
}

/** Browser only: switches between light and dark, saves the choice and returns whether the page is dark now. */
export function toggleTheme(): boolean {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Storage can be blocked: the choice lasts for this page.
  }
  return next === 'dark';
}

/** Browser only: calls `listener` when the system theme changes; returns the function that stops it. */
export function onSystemTheme(listener: () => void): () => void {
  const system = systemTheme();
  system.addEventListener('change', listener);
  return () => system.removeEventListener('change', listener);
}
