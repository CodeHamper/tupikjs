import Search from '../islands/Search.js';

/** Top bar: brand, the search (Ctrl or Cmd K) and the theme switch. The switch is wired by the head script. */
export function Navbar({ brand }: { readonly brand: string }) {
  return (
    <header class="navbar">
      <div class="container navbar-inner">
        <a class="navbar-brand" href="/">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--tk-primary)" />
            <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round" />
          </svg>
          {brand}
        </a>
        <div class="navbar-actions">
          <Search />
          <button type="button" class="btn btn-ghost btn-icon" data-theme-toggle aria-pressed="false" aria-label="Dark theme">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
