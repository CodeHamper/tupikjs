import { useEffect, useRef } from 'preact/hooks';
import { island } from '@tupik/pages';
import { searchCopy } from '@site-data/search';
import { bindDocsSearch } from '../components/guides/search-engine.js';
import { T } from '../components/shell/T.js';

/** Static docs search: loads the Pagefind index from `/pagefind/` on first use and stays silent without a build. */
function DocsSearch() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return bindDocsSearch(root);
  }, []);

  return (
    <div
      class="docs-search"
      role="search"
      ref={rootRef}
      aria-label={searchCopy.label.en}
      data-aria-en={searchCopy.label.en}
      data-aria-pt={searchCopy.label.pt}
      data-docs-search
    >
      <label class="visually-hidden" for="docs-search-input">
        <T en={searchCopy.label.en} pt={searchCopy.label.pt} />
      </label>
      <input
        id="docs-search-input"
        class="docs-search__input"
        type="search"
        placeholder={searchCopy.placeholder.en}
        autocomplete="off"
        spellcheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded="false"
        aria-controls="docs-search-results"
        aria-keyshortcuts="/"
      />
      <kbd class="docs-search__kbd" aria-hidden="true">
        /
      </kbd>
      <div
        id="docs-search-results"
        class="docs-search__panel"
        role="listbox"
        aria-label={searchCopy.results.en}
        data-aria-en={searchCopy.results.en}
        data-aria-pt={searchCopy.results.pt}
        hidden
      />
      <p class="visually-hidden" aria-live="polite" data-search-status />
    </div>
  );
}

export default island('DocsSearch', DocsSearch, { hydrate: 'visible' });
