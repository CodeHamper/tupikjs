import { Fragment } from 'preact';
import type { UiBlock } from '@site-data/ui';
import { codeBlock, copyButton, dedent, esc, md, suffixIds } from '@site-lib/ui-markdown';
import { T } from '../shell/T.js';
import { DemoToolbar } from './DemoToolbar.js';

export interface UiBlocksProps {
  readonly blocks: readonly UiBlock[];
  /** Prefix of the example iframes: /ui/examples/<slug>/<section>-<n>/. */
  readonly examplePath: string;
}

/** In previews an example's h1 becomes h2 (the page already has one); copied code keeps it. */
const demote = (html: string): string => html.replace(/<(\/?)h1\b/g, '<$1h2');

/** Preview HTML of one variant, with unique ids for Portuguese and working asset URLs. */
const preview = (html: string, lang: string | undefined): string =>
  lang === 'pt-BR' ? suffixIds(demote(dedent(html))) : demote(dedent(html));

/** Entrance, stagger, counter or per-word text: the demo gets the "Replay" button. */
const ANIMATED = /\sdata-(motion|motion-text|stagger|count-to)[\s=>]/;

/** Renders the blocks of a section. Localized text appears twice (lang="en" and lang="pt-BR"). */
export function UiBlocks({ blocks, examplePath }: UiBlocksProps) {
  let exampleIndex = 0;
  const items = blocks.map((block) =>
    block.kind === 'example' && block.frame === 'iframe'
      ? { block, frame: (exampleIndex += 1) }
      : { block, frame: 0 },
  );
  return (
    <>
      {items.map(({ block, frame }, itemIndex) => {
        if (block.kind === 'md') {
          return (
            <Fragment key={itemIndex}>
              <div class="doc-text" lang="en" dangerouslySetInnerHTML={{ __html: md(block.text.en) }} />
              <div
                class="doc-text"
                lang="pt-BR"
                dangerouslySetInnerHTML={{ __html: md(block.text.pt) }}
              />
            </Fragment>
          );
        }
        if (block.kind === 'code') {
          const code = codeBlock(block.lang, dedent(block.code));
          return (
            <div key={itemIndex}>
              {block.title && (
                <p class="doc-code-title">
                  <T en={block.title.en} pt={block.title.pt} />
                </p>
              )}
              <div dangerouslySetInnerHTML={{ __html: code }} />
            </div>
          );
        }
        if (block.kind === 'html') {
          return (
            <Fragment key={itemIndex}>
              <div lang="en" dangerouslySetInnerHTML={{ __html: block.html.en }} />
              <div lang="pt-BR" dangerouslySetInnerHTML={{ __html: block.html.pt }} />
            </Fragment>
          );
        }
        const variants =
          typeof block.html === 'string'
            ? [{ lang: undefined, html: block.html }]
            : [
                { lang: 'en', html: block.html.en },
                { lang: 'pt-BR', html: block.html.pt },
              ];
        const animated = variants.some((variant) => ANIMATED.test(variant.html));
        const code = variants.map((variant) => {
          const lang = variant.lang ? ` lang="${variant.lang}"` : '';
          return `<div class="code-block"${lang}><div class="code-block-header"><span>HTML</span>${copyButton('HTML')}</div><pre><code>${esc(dedent(variant.html))}</code></pre></div>`;
        });
        if (block.frame === 'iframe') {
          return (
            <div class="demo" key={itemIndex}>
              <DemoToolbar replay={animated} />
              <div class="demo-stage" data-theme="dark" data-brand="signal">
                <div class="demo-frame">
                  <iframe
                    src={`${examplePath}${frame}/`}
                    title="Example"
                    loading="lazy"
                    style={`height: ${block.height ?? 480}px`}
                  />
                </div>
              </div>
              <div dangerouslySetInnerHTML={{ __html: code.join('') }} />
            </div>
          );
        }
        return (
          <div key={itemIndex}>
            {variants.map((variant, index) => (
              <div class="demo" lang={variant.lang}>
                <DemoToolbar replay={animated} />
                <div class="demo-stage" data-theme="dark" data-brand="signal">
                  <div
                    class={`demo-preview${block.layout === 'block' ? ' demo-plain' : ''}`}
                    dangerouslySetInnerHTML={{ __html: preview(variant.html, variant.lang) }}
                  />
                  {animated && (
                    <template
                      data-replay-source
                      dangerouslySetInnerHTML={{ __html: preview(variant.html, variant.lang) }}
                    />
                  )}
                </div>
                <div dangerouslySetInnerHTML={{ __html: code[index] ?? '' }} />
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
