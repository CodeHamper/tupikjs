/**
 * Inline script of the global head: runs before the first paint and applies the saved theme (or the system
 * preference when nothing is saved) to `<html data-theme>`. The key matches the one `@tupik/ui` uses.
 */
export const THEME_SCRIPT =
  "(function(){try{var t=localStorage.getItem('tupik-theme');if(!t&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t)document.documentElement.dataset.theme=t;}catch(e){}})();";
