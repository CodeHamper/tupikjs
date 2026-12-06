import { Fragment } from 'preact';
import type { ComponentChildren } from 'preact';
import { defineLayout } from '@tupik/pages';

/** Links of the shared navigation, rendered with `.map`. */
const NAV: readonly { readonly href: string; readonly label: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/docs', label: 'Docs' },
  { href: '/users/1', label: 'Ana' },
  { href: '/contact', label: 'Contact' },
];

/** Root layout: `_layout.tsx` default-exports `defineLayout(...)`, so it wraps every page below `pages/`. */
export function Layout({ children }: { children?: ComponentChildren }) {
  return (
    <main class="layout">
      <nav>
        {NAV.map((link) => (
          <Fragment key={link.href}>
            <a href={link.href}>{link.label}</a>{' '}
          </Fragment>
        ))}
      </nav>
      <section>{children}</section>
    </main>
  );
}

export default defineLayout(Layout);
