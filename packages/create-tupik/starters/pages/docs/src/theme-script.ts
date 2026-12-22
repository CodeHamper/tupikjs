/**
 * Inline script for the global head: runs before the first paint. It applies the saved theme (or the system one)
 * and switches it on every `[data-theme-toggle]` click, so the toggle needs no island.
 */
export const THEME_SCRIPT = `(function () {
  var key = 'tupik-theme';
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem(key); } catch { saved = null; }
  var system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.dataset.theme = saved === 'dark' || saved === 'light' ? saved : system;
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
    });
  });
  document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target instanceof Element ? target.closest('[data-theme-toggle]') : null;
    if (!button) return;
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    button.setAttribute('aria-pressed', String(next === 'dark'));
    try { localStorage.setItem(key, next); } catch { /* storage can be blocked */ }
  });
})();`;
