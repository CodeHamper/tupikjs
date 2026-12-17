import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout>
      <section class="section dc-notfound">
        <div class="dc-backdrop" aria-hidden="true" />
        <div class="container container-narrow stack stack-lg">
          <span class="eyebrow">Error 404</span>
          <h1 class="display">This page is not in the docs.</h1>
          <p class="lead">The link may be old or the page may have moved. Start from the introduction, or search with Ctrl K.</p>
          <div class="cluster">
            <a class="btn btn-primary" href="/docs/introduction">
              Go to the introduction
            </a>
            <a class="btn" href="/">
              Documentation home
            </a>
          </div>
        </div>
      </section>
    </Layout>
  ),
});
