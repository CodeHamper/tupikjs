import { definePage } from '@tupik/pages';
import Counter from '../islands/Counter.js';

/** Repeated data in a typed array, rendered with `.map`. */
const LINKS: readonly { readonly href: string; readonly label: string }[] = [
  { href: '/users/1', label: 'User Ana (authenticated)' },
  { href: '/docs', label: 'Docs root' },
  { href: '/docs/getting-started', label: 'Docs page' },
  { href: '/docs/a/b', label: 'Docs wildcard /docs/a/b' },
  { href: '/contact', label: 'Contact form (POST action)' },
];

export default definePage({
  access: 'public',
  // Rendered to dist/client/index.html by `vite build`.
  prerender: true,
  component: () => (
    <>
      <h1>Tupik Pages</h1>
      <ul>
        {LINKS.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
      <Counter />
    </>
  ),
});
