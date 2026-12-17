import { definePage } from '@tupik/pages';
import { PageHeading } from '../components/PageHeading.js';
import { RouteCard } from '../components/RouteCard.js';
import type { RouteCardData } from '../components/RouteCard.js';
import Counter from '../islands/Counter.js';

/** One entry per route file under `src/pages`, rendered with `.map`. */
const ROUTES: readonly RouteCardData[] = [
  {
    href: '/users/1',
    title: 'Profile',
    description: 'A parameterized route that requires a signed-in visitor and cuts a secret field before rendering.',
    access: 'authenticated',
  },
  {
    href: '/docs/getting-started',
    title: 'Docs',
    description: 'A catch-all route that renders whatever path follows /docs.',
    access: 'public',
  },
  {
    href: '/contact',
    title: 'Contact',
    description: 'A form action with same-origin checks, validation and a success alert.',
    access: 'public',
  },
  {
    href: '/does-not-exist',
    title: 'Not found',
    description: 'An unmatched URL renders the 404 page inside the same layout.',
    access: 'public',
  },
];

export default definePage({
  access: 'public',
  // Rendered to dist/client/index.html by `vite build`.
  prerender: true,
  component: () => (
    <section class="section">
      <div class="container stack stack-lg">
        <PageHeading
          eyebrow="Preact SSR and islands"
          title="A small site built from files."
          lead="File routing, access rules, data classes, a form action and an island, all rendered on the server with Preact."
          display
        />
        <div class="grid-auto grid-auto-sm ex-routes">
          {ROUTES.map((route) => (
            <RouteCard key={route.href} route={route} />
          ))}
        </div>
        <article class="card ex-stage">
          <div class="card-body stack">
            <h2 class="title">An island, hydrated on demand</h2>
            <p class="text-muted">
              The counter below is the only interactive part of this page. It loads JavaScript once it scrolls into
              view.
            </p>
            <Counter />
          </div>
        </article>
      </div>
    </section>
  ),
});
