import type { ComponentChildren } from 'preact';
import { SITE } from '../config.js';
import ThemeToggle from '../islands/ThemeToggle.js';

/** Centered layout for sign-in and verification: no sidebar, one framed card on a grid backdrop, theme switch in the corner. */
export function AuthLayout({ children }: { readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <header class="cluster cluster-between px-6 py-4 db-auth-bar">
        <a class="sidebar-brand" href="/">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--tk-primary)" />
            <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round" />
          </svg>
          {SITE.name}
        </a>
        <ThemeToggle />
      </header>
      <main id="content" class="section db-auth">
        <div class="db-backdrop" aria-hidden="true" />
        <div class="container container-narrow">
          <div class="db-stage">{children}</div>
        </div>
      </main>
    </>
  );
}
