import type { UiDocPage } from '@site-data/ui';
import type { ExampleBlock } from './example-page.js';

/** A prerendered iframe example route. */
export interface IframeExampleEntry {
  readonly slug: string;
  readonly id: string;
  readonly block: ExampleBlock;
}

/** Iframe examples of a page, numbered per section exactly like the source site. */
export function iframeExamples(page: UiDocPage): readonly IframeExampleEntry[] {
  return page.sections.flatMap((section) => {
    let index = 0;
    return section.blocks.flatMap((block) =>
      block.kind === 'example' && block.frame === 'iframe'
        ? [{ slug: page.slug, id: `${section.id}-${(index += 1)}`, block }]
        : [],
    );
  });
}

/** Iframe examples of every page. */
export function allIframeExamples(pages: readonly UiDocPage[]): readonly IframeExampleEntry[] {
  return pages.flatMap(iframeExamples);
}

/** Finds one iframe example by page slug and example id. */
export function findIframeExample(
  pages: readonly UiDocPage[],
  slug: string,
  id: string,
): IframeExampleEntry | undefined {
  return allIframeExamples(pages).find((entry) => entry.slug === slug && entry.id === id);
}
