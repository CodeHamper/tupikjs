import type { MarkdownDocument } from './markdown.js';

/**
 * The render memo of the dev server. A change to one content file re-evaluates the module that declares the
 * collection, which would render every file again; with the memo on, a file whose content and settings did not
 * change keeps its HTML. It lives on `globalThis` because the module that renders is evaluated again on every
 * change, and it is off unless the Vite plugin (dev only) turns it on: a build or a server never reads it.
 */
interface MemoStore {
  /** One slot per file and collection settings, so an edited file replaces its own entry. */
  readonly entries: Map<string, { readonly hash: string; readonly source: string; readonly document: MarkdownDocument }>;
  hits: number;
  misses: number;
}

const STORE = Symbol.for('tupik.pages.renderMemo');

/**
 * The slot on `globalThis` that holds the memo. `as unknown as`: `globalThis` has no index signature for symbols, and
 * the slot has to be shared by every copy of this module the dev server evaluates, which a module variable is not.
 */
function slot(): Record<symbol, MemoStore | undefined> {
  return globalThis as unknown as Record<symbol, MemoStore | undefined>;
}

function store(): MemoStore | undefined {
  return slot()[STORE];
}

/** Turns the memo on, empty. */
export function enableRenderMemo(): void {
  slot()[STORE] = { entries: new Map(), hits: 0, misses: 0 };
}

/** Turns the memo off and drops what it held. */
export function disableRenderMemo(): void {
  delete slot()[STORE];
}

/** Drops every memoized render and keeps the memo on: for a change that may alter how files render. */
export function clearRenderMemo(): void {
  store()?.entries.clear();
}

export function renderMemoEnabled(): boolean {
  return store() !== undefined;
}

/** Whether the memo is on, how many renders it holds and how many lookups hit or missed since it was turned on. */
export function renderMemoStats(): { readonly enabled: boolean; readonly size: number; readonly hits: number; readonly misses: number } {
  const memo = store();
  return memo === undefined ? { enabled: false, size: 0, hits: 0, misses: 0 } : { enabled: true, size: memo.entries.size, hits: memo.hits, misses: memo.misses };
}

/** A 53-bit hash of a string (cyrb53), as text: cheap, and only a first filter, since a hit also compares the source. */
function hashText(value: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** A copy the caller may change without changing what the memo holds. */
function copyOf(document: MarkdownDocument): MarkdownDocument {
  return { html: document.html, toc: document.toc.map((heading) => ({ ...heading })) };
}

/** One lookup: `slot` is the file and the settings of its collection, `source` the content of the file. */
export interface MemoKey {
  readonly slot: string;
  readonly source: string;
}

/** The memoized render of a file, when its content hash and its content both match; counts the hit or the miss. */
export function memoGet(key: MemoKey): MarkdownDocument | undefined {
  const memo = store();
  if (memo === undefined) return undefined;
  const entry = memo.entries.get(key.slot);
  if (entry !== undefined && entry.hash === hashText(key.source) && entry.source === key.source) {
    memo.hits += 1;
    return copyOf(entry.document);
  }
  memo.misses += 1;
  return undefined;
}

/** Keeps the render of a file under its content hash, replacing the render of its previous content. */
export function memoSet(key: MemoKey, document: MarkdownDocument): void {
  store()?.entries.set(key.slot, { hash: hashText(key.source), source: key.source, document: copyOf(document) });
}
