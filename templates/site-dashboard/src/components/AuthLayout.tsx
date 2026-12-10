import type { ComponentChildren } from 'preact';
import { SITE } from '../config.js';
import ThemeToggle from '../islands/ThemeToggle.js';

/** Centered layout for sign-in and verification: no sidebar, one card, theme switch in the corner. */
export function AuthLayout({ children }: { readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <header class="cluster cluster-between px-6 py-4">
        <a class="sidebar-brand" href="/">
          {SITE.name}
        </a>
        <ThemeToggle />
      </header>
      <main id="content" class="section">
        <div class="container container-narrow">{children}</div>
      </main>
    </>
  );
}
