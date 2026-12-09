import { useEffect, useRef, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { SearchEntry } from '../types.js';

const MAX_RESULTS = 8;
let indexRequest: Promise<SearchEntry[]> | undefined;

/** `/search.json` is fetched once, on the first open. */
function loadIndex(): Promise<SearchEntry[]> {
  indexRequest ??= fetch('/search.json').then((response) => response.json() as Promise<SearchEntry[]>);
  return indexRequest;
}

/** Entries whose title, section, description or heading contain every word of the query. */
function matchEntries(index: readonly SearchEntry[], query: string): SearchEntry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return index
    .filter((entry) => {
      const text = [entry.title, entry.section, entry.description, entry.heading ?? ''].join(' ').toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .slice(0, MAX_RESULTS);
}

/** Island: the search box and its dialog. Ctrl K (Cmd K on Mac) opens it; arrows move and Enter opens a result. */
function Search() {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState<SearchEntry[]>([]);
  const [active, setActive] = useState(0);
  const [shortcut, setShortcut] = useState('Ctrl K');
  const results = matchEntries(index, query);

  const openSearch = () => {
    dialog.current?.showModal();
    input.current?.focus();
    void loadIndex().then(setIndex);
  };

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut('⌘K');
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        trigger.current?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onInputKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (results.length === 0 ? 0 : (current + step + results.length) % results.length));
    } else if (event.key === 'Enter' && results[active] !== undefined) {
      window.location.assign(results[active].href);
    }
  };

  return (
    <>
      <button ref={trigger} type="button" class="search" aria-haspopup="dialog" onClick={openSearch}>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span class="hidden sm:inline text-muted">Search the docs</span>
        <kbd>{shortcut}</kbd>
      </button>
      <dialog
        ref={dialog}
        class="modal modal-lg"
        aria-labelledby="search-title"
        onClose={() => setQuery('')}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        <div class="modal-header">
          <h2 id="search-title" class="title">
            Search the docs
          </h2>
          <button type="button" class="btn btn-ghost btn-icon" aria-label="Close search" onClick={() => dialog.current?.close()}>
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div class="modal-body stack stack-sm">
          <label class="label sr-only" for="search-input">
            Search titles and headings
          </label>
          <input
            ref={input}
            id="search-input"
            class="input"
            type="search"
            role="combobox"
            autocomplete="off"
            aria-expanded={results.length > 0 ? 'true' : 'false'}
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-activedescendant={results[active] !== undefined ? 'search-result-' + active : undefined}
            placeholder="Search titles and headings"
            value={query}
            onInput={(event) => {
              setQuery(event.currentTarget.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
          />
          <div id="search-results" role="listbox" class="menu" aria-label="Results">
            {query.trim() === '' && <p class="text-sm text-muted">Type to search the titles and headings.</p>}
            {query.trim() !== '' && results.length === 0 && <p class="text-sm text-muted">No page matches that search.</p>}
            {results.map((result, position) => (
              <a
                key={result.href}
                id={'search-result-' + position}
                role="option"
                aria-selected={position === active ? 'true' : 'false'}
                class="menu-item"
                href={result.href}
              >
                <span class="stack stack-xs">
                  <span class="text-sm font-semibold">{result.heading ?? result.title}</span>
                  <span class="text-xs text-muted">
                    {result.section} · {result.title}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}

export default island('Search', Search);
