import { definePage } from '@tupik/pages';

/** Rendered for `notFound()` in a loader and for unmatched browser requests (`app.notFound(pages.notFound)`). */
export default definePage({
  access: 'public',
  title: 'Not found',
  component: () => (
    <section class="section">
      <div class="container">
        <div class="empty empty-dashed">
          <span class="eyebrow">404</span>
          <h1 class="empty-title">Page not found</h1>
          <p class="empty-text">The page you asked for does not exist, or it moved somewhere else.</p>
          <a class="btn btn-primary" href="/">
            Back to home
          </a>
        </div>
      </div>
    </section>
  ),
});
