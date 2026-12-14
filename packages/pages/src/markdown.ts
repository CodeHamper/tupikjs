import { blocks } from './markdown/blocks.js';
import type { MarkdownDocument, MarkdownOptions, RenderContext } from './markdown/context.js';
import { extractFootnotes, footnoteSection } from './markdown/footnotes.js';
import { allowedElements, closeAll } from './markdown/html.js';
import { extractReferences } from './markdown/references.js';

export type { ImageAttributes, InlineTransformContext, LinkAttributes, MarkdownDocument, MarkdownHeading, MarkdownImage, MarkdownLink, MarkdownOptions } from './markdown/context.js';
export { mapText } from './markdown/inline.js';
export type { SlugStyle } from './markdown/slug.js';

/** Private-use characters carry escapes and line breaks inside the renderer; in the source they become U+FFFD. */
const RESERVED = /[-]/g;

function render(source: string, options: MarkdownOptions | undefined): MarkdownDocument {
  const { lines: noteless, footnotes } = extractFootnotes(source.replace(RESERVED, '\ufffd').split(/\r\n|\n|\r/));
  const { lines, references } = extractReferences(noteless);
  const context: RenderContext = {
    headingIds: options?.headingIds ?? false,
    slugs: options?.slugs ?? 'tupik',
    highlight: options?.highlight ?? false,
    smartypants: options?.smartypants !== undefined && options?.smartypants !== false,
    smartDashes: options?.smartypants === true || (typeof options?.smartypants === 'object' && options.smartypants.dashes !== false),
    transformInline: options?.transformInline,
    linkAttributes: options?.linkAttributes,
    image: options?.image,
    transformCodeSpan: options?.transformCodeSpan,
    transform: { path: options?.path, slug: options?.slug, heading: false, seen: new Set() },
    toc: [],
    ids: { taken: new Set(), next: new Map() },
    html: { allowed: allowedElements(options?.html), open: [] },
    references,
    footnotes,
    referenced: new Map(),
    codes: [],
    codeTexts: [],
    held: [],
  };
  const body = blocks(lines, context) + closeAll(context.html);
  const notes = footnoteSection(context, (noteLines) => blocks(noteLines, context) + closeAll(context.html));
  return { html: notes === '' ? body : `${body}\n${notes}`, toc: context.toc };
}

/**
 * Markdown to HTML, safe by construction: raw HTML is escaped unless `html` allows the element (then it is rebuilt
 * with safe attributes), and link and image URLs are limited to http(s), mailto, `#` and relative paths. CommonMark
 * blocks and inlines, plus GFM tables, task lists, strikethrough, autolinks and footnotes; every
 * scan is linear in the input, and nesting stops at 32 levels.
 */
export function renderMarkdown(source: string, options?: MarkdownOptions): string {
  return render(source, options).html;
}

/** Like `renderMarkdown`, with heading ids on by default and the table of contents of the document. */
export function renderMarkdownWithToc(source: string, options?: MarkdownOptions): MarkdownDocument {
  return render(source, { ...(options ?? {}), headingIds: options?.headingIds ?? true });
}
