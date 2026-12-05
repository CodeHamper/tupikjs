import { definePage } from '@tupik/pages';
import Counter from '../islands/Counter.js';
import { Layout } from './_layout.js';

/** Repeated data in a typed array, rendered with `.map`. */
const LINKS: readonly { readonly href: string; readonly label: string }[] = [
  { href: '/users/1', label: 'User Ana (authenticated)' },
  { href: '/docs', label: 'Docs root' },
  { href: '/docs/getting-started', label: 'Docs page' },
  { href: '/docs/a/b', label: 'Docs wildcard /docs/a/b' },
];

export default definePage({
  access: 'public',
  component: () => (
    <Layout>
      <h1>Tupik Pages</h1>
      <ul>
        {LINKS.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.label}</a>
          </li>
        ))}
      </ul>
      <Counter />
    </Layout>
  ),
});
