import { useEffect, useRef } from 'preact/hooks';
import { island } from '@tupik/pages';
import { searchCopy } from '@site-data/search';
import { bindDocsSearch } from '../components/guides/search-engine.js';
import { T } from '../components/shell/T.js';

interface DocsSearchProps {
  /** Prefix of the ids. A page with a second search (the 404) gives it another one. */
  readonly id?: string;
}

/**
 * Static docs search: loads the Pagefind index from `/pagefind/` on first use and stays silent without a build.
 * The shortcuts that focus it are in components/shell/search-shortcut-script.ts.
 */
function DocsSearch({ id = 'docs-search' }: DocsSearchProps) {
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
      <label class="visually-hidden" for={`${id}-input`}>
        <T en={searchCopy.label.en} pt={searchCopy.label.pt} />
      </label>
      <input
        id={`${id}-input`}
        class="docs-search__input"
        type="search"
        placeholder={searchCopy.placeholder.en}
        autocomplete="off"
        spellcheck={false}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded="false"
        aria-controls={`${id}-results`}
        aria-keyshortcuts="/ Control+K Meta+K"
      />
      <kbd class="docs-search__kbd" aria-hidden="true">
        /
      </kbd>
      <div
        id={`${id}-results`}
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

// The name is the file name: that is how the client finds the module (see test/islands.test.ts).
export default island('search-docs', DocsSearch, { hydrate: 'visible' });
