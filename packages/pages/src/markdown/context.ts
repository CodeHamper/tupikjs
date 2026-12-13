import type { HtmlState } from './html.js';
import type { Reference } from './references.js';
import type { SlugState, SlugStyle } from './slug.js';

/** Options shared by `renderMarkdown`, `renderMarkdownWithToc` and `defineCollection`. */
export interface MarkdownOptions {
  /** Give every heading an `id` for in-page anchors (default false). */
  readonly headingIds?: boolean;
  /**
   * HTML elements the text may use, such as `['details', 'summary', 'kbd']`. Default: none, every tag is escaped.
   * Allowed tags are rebuilt with safe attributes only (`class`, `title`, `lang`, `dir`, `open` on details), unclosed
   * ones are closed, and elements that run code or load content (script, iframe, style, forms...) cannot be allowed.
   */
  readonly html?: readonly string[];
  /** Heading ids: `tupik` (ASCII, the default) or `github` (the ids GitHub, Astro and rehype-slug give). */
  readonly slugs?: SlugStyle;
  /**
   * Color fenced code in a language `@tupik/pages/highlight` knows (rust, ts, bash, toml, json...) with
   * `<span class="tok-*">`; style it with `@tupik/ui` or your own CSS. Default false.
   */
  readonly highlight?: boolean;
  /**
   * Educate quotes, dashes and ellipses in prose text, as smartypants does: `"quoted"` becomes “quoted”, `--` an
   * en dash and `...` an ellipsis. Code spans, URLs, link destinations and footnote labels are never touched.
   * `true` educates everything; `{ dashes: false }` keeps `--`/`---` as written. Default false.
   */
  readonly smartypants?: boolean | { readonly dashes?: boolean };
  /**
   * Rewrite each inline source (paragraph, heading, list item...) before links and emphasis are parsed, so a
   * transform can linkify terms by returning Markdown such as `[Tupik](/framework/)`. Code spans are extracted
   * before this runs, so their content is unreachable. The source carries private-use placeholders for code spans
   * (`\uE0F0n\uE0F1`) and escaped punctuation (`\uE000` + char): do not alter or remove them. The returned source
   * is parsed under the same safety rules as the original.
   */
  readonly transformInline?: (source: string) => string;
}

/** One heading of the table of contents. */
export interface MarkdownHeading {
  readonly depth: number;
  readonly id: string;
  /** Plain text of the heading, not HTML: render it as text (JSX escapes it), never as markup. */
  readonly text: string;
}

/** A rendered document: its HTML and the headings found while rendering it. */
export interface MarkdownDocument {
  readonly html: string;
  readonly toc: readonly MarkdownHeading[];
}

/** State of one render: options, headings, open HTML elements and footnotes. */
export interface RenderContext {
  readonly headingIds: boolean;
  readonly slugs: SlugStyle;
  readonly highlight: boolean;
  /** Smartypants on: quotes and ellipses are educated; dashes follow `smartDashes`. */
  readonly smartypants: boolean;
  /** Educate `--`/`---` to en/em dashes (only meaningful with `smartypants`). */
  readonly smartDashes: boolean;
  /** Inline-source rewrite before link parsing, when the caller supplied one. */
  readonly transformInline: ((source: string) => string) | undefined;
  readonly toc: MarkdownHeading[];
  readonly ids: SlugState;
  readonly html: HtmlState;
  /** Link reference definitions by normalized label. */
  readonly references: ReadonlyMap<string, Reference>;
  /** Footnote definitions by label, as raw lines. */
  readonly footnotes: ReadonlyMap<string, readonly string[]>;
  /** Referenced labels in order of first reference: the note's number and how many references it has so far. */
  readonly referenced: Map<string, { readonly number: number; count: number }>;
  /** Code spans of the inline text being rendered, held out while emphasis and links run around them. */
  readonly codes: string[];
}

/** Deeper blockquotes and lists stay as text: each level is one recursion. */
export const MAX_DEPTH = 32;
