import type { SearchEntry } from '../types.js';

const MAX_RESULTS = 8;

/** Lowercase without accents, so "configuracao" finds "Configuração". */
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Entries whose title, section, description or heading contain every word of the query; pages and headings named like it come first. */
export function matchEntries(index: readonly SearchEntry[], query: string): SearchEntry[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const named = (entry: SearchEntry): number => (words.every((word) => plain(entry.heading ?? entry.title).includes(word)) ? 0 : 1);
  return index
    .filter((entry) => {
      const text = plain([entry.title, entry.section, entry.description, entry.heading ?? ''].join(' '));
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => named(a) - named(b))
    .slice(0, MAX_RESULTS);
}
