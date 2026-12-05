import type { ComponentChildren } from 'preact';

/** Shared layout component; files starting with `_` are not routes. */
export function Layout({ children }: { children: ComponentChildren }) {
  return (
    <main class="layout">
      <nav>
        <a href="/">Home</a> <a href="/docs">Docs</a> <a href="/users/1">Ana</a>
      </nav>
      <section>{children}</section>
    </main>
  );
}
