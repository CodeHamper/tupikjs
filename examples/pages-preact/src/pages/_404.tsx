import { definePage } from '@tupik/pages';

/** Rendered for `notFound()` in a loader and for unmatched browser requests (`app.notFound(pages.notFound)`). */
export default definePage({
  access: 'public',
  title: 'Not found',
  component: () => (
    <>
      <h1>Page not found</h1>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </>
  ),
});
