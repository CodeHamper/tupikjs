import { SEARCH_LIMIT, searchCopy } from '@site-data/search';

interface PagefindResult {
  readonly url: string;
  readonly excerpt: string;
  readonly meta: { readonly title?: string };
}

interface PagefindResponse {
  readonly results: readonly { data(): Promise<PagefindResult> }[];
}

interface Pagefind {
  search(query: string): Promise<PagefindResponse | null>;
  destroy(): Promise<void>;
}

type CopyKey = keyof typeof searchCopy;

/**
 * Wire the static docs search inside `root`. The Pagefind index is imported from
 * `/pagefind/` on first use, so a build without a search index keeps working.
 * Returns the cleanup for the listeners and the language observer.
 */
export function bindDocsSearch(root: HTMLElement): (() => void) | undefined {
  const inputField = root.querySelector<HTMLInputElement>('.docs-search__input');
  const panelEl = root.querySelector<HTMLElement>('.docs-search__panel');
  const statusEl = root.querySelector<HTMLElement>('[data-search-status]');
  if (!inputField || !panelEl || !statusEl) return undefined;
  const input: HTMLInputElement = inputField;
  const panel: HTMLElement = panelEl;
  const status: HTMLElement = statusEl;

  const html = document.documentElement;
  const lang = (): 'en' | 'pt' => (html.getAttribute('data-lang') === 'pt-BR' ? 'pt' : 'en');
  const copy = (key: CopyKey): string => searchCopy[key][lang()];

  let pagefind: Promise<Pagefind> | undefined;
  let indexLang: string | undefined;
  let active = -1;
  let timer: number | undefined;
  let ticket = 0;

  async function engine(): Promise<Pagefind> {
    const current = html.getAttribute('lang') ?? 'en';
    const url = '/pagefind/pagefind.js';
    pagefind ??= import(/* @vite-ignore */ url) as Promise<Pagefind>;
    const loaded = await pagefind;
    if (indexLang !== undefined && indexLang !== current) await loaded.destroy();
    indexLang = current;
    return loaded;
  }

  const options = (): HTMLAnchorElement[] => [...panel.querySelectorAll<HTMLAnchorElement>('[role="option"]')];

  function setActive(index: number): void {
    const items = options();
    active = items.length === 0 ? -1 : (index + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute('aria-selected', i === active ? 'true' : 'false'));
    const current = items[active];
    if (current) {
      input.setAttribute('aria-activedescendant', current.id);
      current.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function open(isOpen: boolean): void {
    panel.hidden = !isOpen;
    input.setAttribute('aria-expanded', String(isOpen));
    if (!isOpen) setActive(-1);
  }

  function message(text: string): void {
    const note = document.createElement('p');
    note.className = 'docs-search__note';
    note.textContent = text;
    panel.replaceChildren(note);
    status.textContent = text;
    open(true);
  }

  function render(results: readonly PagefindResult[]): void {
    if (results.length === 0) return message(copy('empty'));
    panel.replaceChildren(
      ...results.map((result, i) => {
        const option = document.createElement('a');
        option.id = `docs-search-option-${i}`;
        option.className = 'docs-search__result';
        option.href = result.url;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        const title = document.createElement('span');
        title.className = 'docs-search__title';
        title.textContent = result.meta.title ?? result.url;
        const excerpt = document.createElement('span');
        excerpt.className = 'docs-search__excerpt';
        excerpt.innerHTML = result.excerpt;
        option.append(title, excerpt);
        return option;
      }),
    );
    status.textContent = copy('count').replace('{n}', String(results.length));
    open(true);
  }

  async function run(query: string): Promise<void> {
    const mine = (ticket += 1);
    if (query.trim() === '') return open(false);
    try {
      const response = await (await engine()).search(query);
      const results = await Promise.all((response?.results ?? []).slice(0, SEARCH_LIMIT).map((result) => result.data()));
      if (mine === ticket) render(results);
    } catch {
      if (mine === ticket) message(copy('error'));
    }
  }

  function syncLang(): void {
    input.placeholder = copy('placeholder');
    if (input.value.trim() !== '') void run(input.value);
  }

  const onInput = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void run(input.value), 120);
  };
  const onFocus = (): void => {
    if (input.value.trim() !== '' && panel.childElementCount > 0) open(true);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (panel.hidden) return;
      setActive(event.key === 'ArrowDown' ? active + 1 : active - 1);
    } else if (event.key === 'Enter') {
      const target = options()[active] ?? options()[0];
      if (target && !panel.hidden) {
        event.preventDefault();
        window.location.assign(target.href);
      }
    } else if (event.key === 'Escape') {
      if (panel.hidden) input.value = '';
      open(false);
    }
  };
  const onShortcut = (event: KeyboardEvent): void => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    input.focus();
    input.select();
  };
  const onDocumentClick = (event: MouseEvent): void => {
    if (!root.contains(event.target as Node)) open(false);
  };

  input.addEventListener('input', onInput);
  input.addEventListener('focus', onFocus);
  input.addEventListener('keydown', onKeyDown);
  document.addEventListener('keydown', onShortcut);
  document.addEventListener('click', onDocumentClick);
  const observer = new MutationObserver(syncLang);
  observer.observe(html, { attributes: true, attributeFilter: ['data-lang'] });
  syncLang();

  return () => {
    input.removeEventListener('input', onInput);
    input.removeEventListener('focus', onFocus);
    input.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keydown', onShortcut);
    document.removeEventListener('click', onDocumentClick);
    observer.disconnect();
  };
}
