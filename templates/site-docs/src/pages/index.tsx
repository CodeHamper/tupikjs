import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { DOC_PAGES } from '../data/docs.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/docs">
      <section class="section">
        <div class="container container-narrow stack stack-lg">
          <span class="eyebrow">Documentation</span>
          <h1 class="display">Everything you need, in order.</h1>
          <div class="grid-auto grid-auto-sm">
            {DOC_PAGES.map((page) => (
              <a key={page.slug} class="card card-link" href={'/docs/' + page.slug}>
                <div class="card-body stack stack-sm">
                  <span class="eyebrow">{page.section}</span>
                  <h2 class="title">{page.title}</h2>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  ),
});
