import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="">
      <section class="section">
        <div class="container stack stack-lg text-center">
          <span class="eyebrow">Error 404</span>
          <h1 class="display">This page moved or never existed.</h1>
          <p class="lead">Check the address, or start again from the home page.</p>
          <div class="hero-actions justify-center">
            <a class="btn btn-primary btn-lg" href="/">
              Back to home
            </a>
          </div>
        </div>
      </section>
    </Layout>
  ),
});
