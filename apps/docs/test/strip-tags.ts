/**
 * Visible text of a trusted content string (titles and cells written in `src/data`), used to build expected
 * strings. It drops each `<...>` run with one left-to-right scan, the same result as the regular expression
 * `/<[^>]+>/g`, without a replace that could be read as an HTML sanitizer: it is not one and never sees user input.
 */
export function stripTags(html: string): string {
  let text = '';
  let from = 0;
  for (;;) {
    const open = html.indexOf('<', from);
    if (open === -1) break;
    const close = html.indexOf('>', open + 1);
    if (close === -1) break;
    // `<>` has nothing inside, so it is text, as with the regular expression.
    text += html.slice(from, open) + (close === open + 1 ? '<>' : '');
    from = close + 1;
  }
  return text + html.slice(from);
}
