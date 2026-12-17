import { definePage } from '@tupik/pages';
import { l } from '@site-data/i18n';
import { T } from '../components/shell/T.js';
import { pageHead } from '../lib/head.js';

function NotFound() {
  return (
    <section class="container section">
      <p class="eyebrow">$ cat 404.md</p>
      <h1 class="display">
        <T en="Page not found" pt="Página não encontrada" />
      </h1>
      <p class="lead">
        <T en="The page you asked for does not exist in this pilot." pt="A página que você pediu não existe neste piloto." />
      </p>
      <p>
        <a class="btn btn-primary" href="/">
          <T en="Back to home" pt="Voltar para a home" />
        </a>
      </p>
    </section>
  );
}

export default definePage({
  access: 'public',
  title: 'Page not found · Tupik',
  head: pageHead({
    title: l('Page not found · Tupik', 'Página não encontrada · Tupik'),
    description: l('This page does not exist.', 'Esta página não existe.'),
    path: '/404/',
    index: false,
  }),
  component: NotFound,
});
