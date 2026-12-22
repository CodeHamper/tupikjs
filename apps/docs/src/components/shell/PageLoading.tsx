import { PAGE_LOADING_SCRIPT } from '../../lib/page-loading.js';

/** The loading bar of every page and the script that shows it. Hidden while idle, also from assistive technology. */
export function PageLoading() {
  return (
    <>
      <div
        class="loading-bar"
        role="progressbar"
        aria-label="Loading page"
        data-aria-en="Loading page"
        data-aria-pt="Carregando a página"
        data-page-loading
        hidden
      />
      <script dangerouslySetInnerHTML={{ __html: PAGE_LOADING_SCRIPT }} />
    </>
  );
}
