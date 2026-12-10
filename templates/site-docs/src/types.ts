/** One row of `/search.json`: a page, or one of its headings (then `heading` is set and `href` points at the anchor). */
export interface SearchEntry {
  readonly title: string;
  readonly section: string;
  readonly description: string;
  readonly href: string;
  readonly heading?: string;
}
