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

/** A free id for `text`: `tupik` repeats as `a-2`, `a-3`; `github` as `a-1`, `a-2`. Adds the id to `taken`. */
export function uniqueSlug(text: string, style: SlugStyle, taken: Set<string>): string {
  const base = style === 'github' ? githubSlug(text) : tupikSlug(text);
  let id = base;
  for (let suffix = style === 'github' ? 1 : 2; taken.has(id); suffix += 1) id = `${base}-${suffix}`;
  taken.add(id);
  return id;
}
