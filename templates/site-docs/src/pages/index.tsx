import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { QuickStart } from '../components/QuickStart.js';
import { SectionCards } from '../components/SectionCards.js';
import { SITE } from '../config.js';
import { navGroups } from '../content/collection.js';

export default definePage({
  access: 'public',
  prerender: true,
  head: { canonical: SITE.origin + '/' },
  component: () => (
    <Layout>
      <section class="section dc-home">
        <div class="dc-backdrop" aria-hidden="true" />
        <div class="container stack stack-xl">
          <header class="stack stack-sm dc-hero">
            <span class="eyebrow">Documentation</span>
            <h1 class="display">Pages that render on the server, with JavaScript only where a page needs it.</h1>
            <p class="lead">
              Tupik Pages turns each file in src/pages into a route, reads Markdown with checked frontmatter and hydrates small
              islands such as search and feedback. Start with the quick start, then read the guides in order.
            </p>
            <div class="cluster">
              <a class="btn btn-primary" href="/docs/introduction">
                Read the introduction
              </a>
              <a class="btn" href="/docs/installation">
                Install the starter
              </a>
            </div>
          </header>
          <div class="stack dc-block">
            <h2 class="headline">Quick start</h2>
            <QuickStart />
          </div>
          <div class="stack dc-block">
            <h2 class="headline">Browse the docs</h2>
            <SectionCards groups={navGroups()} />
          </div>
        </div>
      </section>
    </Layout>
  ),
});
