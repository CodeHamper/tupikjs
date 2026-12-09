import { definePage } from '@tupik/pages';
import { AuthLayout } from '../components/AuthLayout.js';

export default definePage({
  access: 'public',
  title: 'Page not found',
  component: () => (
    <AuthLayout>
      <section class="empty card-body" aria-labelledby="not-found-title">
        <p class="eyebrow">404</p>
        <h1 class="headline" id="not-found-title">
          This page is not in your workspace
        </h1>
        <p class="text-muted">The link may be old, or the page was moved. Go back to the overview to keep working.</p>
        <div class="cluster">
          <a class="btn btn-primary" href="/">
            Back to overview
          </a>
        </div>
      </section>
    </AuthLayout>
  ),
});
