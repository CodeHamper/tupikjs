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
   * is parsed under the same safety rules as the original. Calls run in document order, footnote bodies last.
   * The optional second argument tells which document and which kind of source this is; see
   * `InlineTransformContext`. Link syntax (`[text](url)`, `[text][label]`) and inline HTML are still in the
   * source: a transform that must not touch them has to skip them itself, or wrap its work in `mapText`, which
   * hands it only the text outside links, HTML tags and placeholders.
   */
  readonly transformInline?: (source: string, context: InlineTransformContext) => string;
  /**
   * Extra attributes for the links the parser builds from `[text](url)` and `[text][label]`; autolinks, bare URLs,
   * images and footnote links never reach it. Called once per link, in document order, with the link as it will
   * be written (`href` after the URL safety check, `title` as plain text) and the same context `transformInline`
   * gets. Return `undefined` to leave the link as it is. Only the four attributes of `LinkAttributes` are read,
   * anything else in the returned object is ignored, and every value is escaped. `target` is emitted only as
   * `_blank`, and then `rel` always carries `noopener`.
   */
  readonly linkAttributes?: (link: MarkdownLink, context: InlineTransformContext) => LinkAttributes | undefined;
  /**
   * Extra attributes for the images written as `![alt](url)` and `![alt][label]`: the intrinsic size (so the page
   * does not shift while the image loads), a `srcset` and a class. Called once per image, in document order, with
   * the image as it will be written (`src` after the URL safety check, `alt` and `title` as plain text) and the
   * same context `transformInline` gets. Return `undefined` to leave the image as it is. Only the attributes of
   * `ImageAttributes` are read, anything else in the returned object is ignored, and every value is escaped.
   * `width` and `height` are written only as positive whole numbers, and a `srcset` with a candidate URL that
   * `src` would not accept is dropped whole. The renderer does no I/O: the sizes come from a table you build.
   */
  readonly image?: (image: MarkdownImage, context: InlineTransformContext) => ImageAttributes | undefined;
  /**
   * Replace an inline code span with your own HTML, called once per span in document order with the code as
   * written (backticks removed, nothing escaped yet) and the same context `transformInline` gets. Return
   * `undefined` to keep the default `<code>…</code>`. The returned string is inserted verbatim: it is trusted
   * HTML, like a custom `render`, so escape the code text yourself when you write it. Fenced and indented code
   * blocks never reach it. The plain text of a transformed span (heading ids, the toc, link titles and image
   * alt text) is the code text as written, without the hook's own markup or words.
   */
  readonly transformCodeSpan?: (code: string, context: InlineTransformContext) => string | undefined;
  /**
   * File path of the document, handed to `transformInline` as `context.path`. `defineCollection` sets it to the
   * key of each file in `files`. It changes nothing in the output by itself.
   */
  readonly path?: string;
  /** Slug of the document, handed to `transformInline` as `context.slug`; `defineCollection` sets it per entry. */
  readonly slug?: string;
}

/** A link handed to `linkAttributes`. */
export interface MarkdownLink {
  /** The destination as written in the HTML: it already passed the URL safety check. */
  readonly href: string;
  /** The link title as plain text, when the link has one. */
  readonly title?: string;
  /** True for an absolute `http://` or `https://` URL. A path, a `#fragment` and `mailto:` are not external. */
  readonly external: boolean;
}

/** What `linkAttributes` may add to an `<a>`: a closed list, each value escaped. */
export interface LinkAttributes {
  readonly class?: string;
  /** Only `_blank`; `rel` then gets `noopener` when it does not have it. */
  readonly target?: '_blank';
  readonly rel?: string;
  readonly hreflang?: string;
}

/** An image handed to the `image` option. */
export interface MarkdownImage {
  /** The source as written in the HTML: it already passed the URL safety check. */
  readonly src: string;
  /** The alternative text as plain text. */
  readonly alt: string;
  /** The image title as plain text, when the image has one. */
  readonly title?: string;
}

/** What the `image` option may add to an `<img>`: a closed list, each value checked and escaped. */
export interface ImageAttributes {
  /** Intrinsic width in pixels: a positive whole number. */
  readonly width?: number;
  /** Intrinsic height in pixels: a positive whole number. */
  readonly height?: number;
  /** Candidates as `url`, `url 640w` or `url 2x`, separated by commas; each URL must be http(s) or a path. */
  readonly srcset?: string;
  readonly sizes?: string;
  readonly class?: string;
  /** Only `eager`, for an image above the fold; the default stays `lazy`. */
  readonly loading?: 'eager';
}

/** Second argument of `transformInline`, `linkAttributes`, `image` and `transformCodeSpan`: the document being rendered and the kind of inline source. */
export interface InlineTransformContext {
  /** `MarkdownOptions.path`: in a collection, the file's key in `files` (as given, not resolved). */
  readonly path: string | undefined;
  /** `MarkdownOptions.slug`: in a collection, the entry's slug. */
  readonly slug: string | undefined;
  /** True when the source is the text of a heading (ATX `#` or setext underline). */
  readonly heading: boolean;
  /**
   * Empty at the start of each document and shared by every call while rendering it, so a transform can act on
   * the first mention only: add a key when it acts, skip when the key is there.
   */
  readonly seen: Set<string>;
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
  readonly transformInline: ((source: string, context: InlineTransformContext) => string) | undefined;
  /** Extra attributes for parser-built links, when the caller supplied the callback. */
  readonly linkAttributes: ((link: MarkdownLink, context: InlineTransformContext) => LinkAttributes | undefined) | undefined;
  /** Extra attributes for images, when the caller supplied the callback. */
  readonly image: ((image: MarkdownImage, context: InlineTransformContext) => ImageAttributes | undefined) | undefined;
  /** Replacement HTML for inline code spans, when the caller supplied the callback. */
  readonly transformCodeSpan: ((code: string, context: InlineTransformContext) => string | undefined) | undefined;
  /** What `transformInline` and `linkAttributes` receive; `heading` is flipped while a heading renders. */
  readonly transform: { readonly path: string | undefined; readonly slug: string | undefined; heading: boolean; readonly seen: Set<string> };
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
  /** The same code spans as written (backticks removed): their plain text, for attributes and titles. */
  readonly codeTexts: string[];
  /** Links, images and bare-URL anchors of the inline text being rendered, held out while emphasis runs around them. */
  readonly held: string[];
}

/** Deeper blockquotes and lists stay as text: each level is one recursion. */
export const MAX_DEPTH = 32;
