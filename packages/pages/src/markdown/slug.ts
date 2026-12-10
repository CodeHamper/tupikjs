/** How heading ids are built: `tupik` (ASCII, accents removed) or `github` (the ids GitHub, Astro and rehype-slug give). */
export type SlugStyle = 'tupik' | 'github';

/** Lowercase ASCII slug: accents are removed, a few letters without a decomposition are folded and every run of other characters becomes one dash. */
function tupikSlug(text: string): string {
  const base = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base === '' ? 'section' : base;
}

/** GitHub's rule: lowercase, drop every character that is not a letter, mark, number, space, `-` or `_`, spaces become `-`. */
function githubSlug(text: string): string {
  const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
  return base === '' ? 'section' : base;
}

/** Ids already used in a document, and the next suffix to try for each base, so repeats cost constant time. */
export interface SlugState {
  readonly taken: Set<string>;
  readonly next: Map<string, number>;
}

/** A free id for `text`: `tupik` repeats as `a-2`, `a-3`; `github` as `a-1`, `a-2`. Adds the id to `state`. */
export function uniqueSlug(text: string, style: SlugStyle, state: SlugState): string {
  const base = style === 'github' ? githubSlug(text) : tupikSlug(text);
  let id = base;
  let suffix = state.next.get(base) ?? (style === 'github' ? 1 : 2);
  if (state.taken.has(id)) {
    for (id = `${base}-${suffix}`; state.taken.has(id); id = `${base}-${suffix}`) suffix += 1;
    suffix += 1;
  }
  state.next.set(base, suffix);
  state.taken.add(id);
  return id;
}
