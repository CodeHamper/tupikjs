import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/">
      <section class="section bl-masthead">
        <div class="container container-narrow stack stack-lg">
          <div class="stack stack-sm bl-masthead-head">
            <span class="eyebrow">404</span>
            <h1 class="display">This page is not here</h1>
            <p class="lead">The link may be old, or the post may still be a draft.</p>
          </div>
          <div class="cluster">
            <a class="btn btn-primary" href="/">
              All posts
            </a>
            <a class="btn btn-ghost" href="/about">
              About
            </a>
          </div>
        </div>
      </section>
    </Layout>
  ),
});
