/** Remove the common indentation and the blank edges of a template literal. */
export function dedent(text: string): string {
  const lines = text.replace(/^\n+|\s+$/g, '').split('\n');
  const sizes = lines.filter((line) => line.trim()).map((line) => /^ */.exec(line)?.[0].length ?? 0);
  const min = sizes.length > 0 ? Math.min(...sizes) : 0;
  return lines.map((line) => line.slice(min)).join('\n');
}

/** Suffix ids and their references with `-pt`, so both language variants can live in the same document. */
export function suffixIds(html: string): string {
  const local = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  return html
    .replace(
      /\b(id|for|aria-controls|aria-labelledby|aria-describedby|aria-owns|aria-activedescendant|aria-details|aria-errormessage|popovertarget|commandfor|headers|form|data-open|list)="([^"]+)"/g,
      (_match, attr: string, value: string) => `${attr}="${value.split(/\s+/).map((part) => `${part}-pt`).join(' ')}"`,
    )
    .replace(/href="#([^"]+)"/g, (match, id: string) => (local.has(id) ? `href="#${id}-pt"` : match))
    .replace(/url\((['"]?)#([^'")\s]+)\1\)/g, 'url($1#$2-pt$1)');
}
