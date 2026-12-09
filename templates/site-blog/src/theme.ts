/**
 * Inline script for the global head: it runs before the first paint, applies the saved theme (the same `tupik-theme`
 * key that `@tupik/ui` uses) and turns every `[data-theme-toggle]` button into a light/dark switch.
 */
export const THEME_SCRIPT = `(function () {
  var root = document.documentElement;
  var key = 'tupik-theme';
  function read() {
    try { return localStorage.getItem(key); } catch (error) { return null; }
  }
  function isDark() {
    return root.dataset.theme === 'dark';
  }
  function sync() {
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(isDark()));
  }
  var saved = read();
  if (saved) root.dataset.theme = saved;
  document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest('[data-theme-toggle]') : null;
    if (!button) return;
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem(key, next); } catch (error) { /* no storage: the choice lasts for this page */ }
    sync();
  });
  document.addEventListener('DOMContentLoaded', sync);
})();`;
