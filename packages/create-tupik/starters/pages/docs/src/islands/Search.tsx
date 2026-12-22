import { useEffect, useRef, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { matchEntries } from '../content/search.js';
import type { SearchEntry } from '../types.js';

/** `/search.json` is fetched on the first open and kept; a failed request is not kept, so the next try asks again. */
let index: readonly SearchEntry[] | undefined;

async function loadIndex(): Promise<readonly SearchEntry[]> {
  if (index !== undefined) return index;
  const response = await fetch('/search.json');
  if (!response.ok) throw new Error(`search index: ${response.status}`);
  index = (await response.json()) as SearchEntry[];
  return index;
}

/** Island: the search box and its command palette. Ctrl K (Cmd K on Mac) opens and closes it; arrows move, Enter opens a result. */
function Search() {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<readonly SearchEntry[]>([]);
  const [load, setLoad] = useState<'busy' | 'ready' | 'failed'>('busy');
  const [active, setActive] = useState(0);
  const [shortcut, setShortcut] = useState('Ctrl K');
  const results = matchEntries(entries, query);
  const typed = query.trim() !== '';

  const fetchIndex = () => {
    setLoad('busy');
    loadIndex().then(
      (rows) => {
        setEntries(rows);
        setLoad('ready');
      },
      () => setLoad('failed'),
    );
  };
  const open = () => {
    if (dialog.current?.open) return;
    dialog.current?.showModal();
    fetchIndex();
  };

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut('⌘ K');
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else open();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The focus stays in the field, so the browser does not scroll the list to the active option by itself.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, query]);

  const onInputKey = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (results.length === 0 ? 0 : (current + step + results.length) % results.length));
    } else if (event.key === 'Enter') {
      list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.click();
    }
  };

  return (
    <>
      <button type="button" class="search" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" aria-label="Search the docs" onClick={open}>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span class="text-muted">
          Search<span class="hidden sm:inline"> the docs</span>
        </span>
        <kbd class="hidden sm:inline">{shortcut}</kbd>
      </button>
      <dialog
        ref={dialog}
        class="modal command"
        aria-label="Search the docs"
        onClose={() => {
          setQuery('');
          setActive(0);
        }}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        <div class="command-search">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            class="command-input"
            type="text"
            role="combobox"
            autocomplete="off"
            autofocus
            aria-label="Search titles and headings"
            aria-expanded={results.length > 0}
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
          <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="Close search" onClick={() => dialog.current?.close()}>
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div ref={list} id="search-results" role="listbox" class="command-list" aria-label="Results" hidden={results.length === 0}>
          {results.map((result, position) => (
            <a
              key={result.href}
              id={'search-result-' + position}
              role="option"
              tabIndex={-1}
              aria-selected={position === active}
              class="command-item"
              href={result.href}
              onClick={() => dialog.current?.close()}
            >
              <span class="stack stack-xs">
                <span class="font-semibold">{result.heading ?? result.title}</span>
                <span class="text-xs text-muted">
                  {result.section} · {result.title}
                </span>
              </span>
            </a>
          ))}
        </div>
        {load === 'failed' ? (
          <div class="command-empty" role="alert">
            <p>The search could not be loaded.</p>
            <button type="button" class="btn btn-sm mt-3" onClick={fetchIndex}>
              Try again
            </button>
          </div>
        ) : load === 'busy' ? (
          <div class="loading" role="status">
            Loading the search…
          </div>
        ) : (
          <p class={results.length > 0 ? 'sr-only' : 'command-empty'} role="status">
            {!typed ? 'Type to search the titles and headings.' : results.length === 0 ? `No page matches "${query.trim()}".` : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
          </p>
        )}
      </dialog>
    </>
  );
}

export default island('Search', Search);
