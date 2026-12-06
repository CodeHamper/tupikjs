import { renderMarkdown } from '@tupik/pages/content';
import type { UiBlock } from '@site-data/ui/types';
import { dedent, suffixIds } from '../lib/text.js';
import { T } from './T.js';

const demote = (html: string): string => html.replace(/<(\/?)h1\b/g, '<$1h2');
const preview = (html: string, lang: string | null): string => (lang === 'pt-BR' ? suffixIds(demote(html)) : demote(html));

function codeBlock(lang: string, code: string, key: string) {
  return (
    <div class="code-block" key={key}>
      <div class="code-block-header">
        <span>{lang}</span>
      </div>
      <pre>
        <code>{dedent(code)}</code>
      </pre>
    </div>
  );
}

function block(item: UiBlock, key: number) {
  if (item.kind === 'md') {
    return [
      <div key={`${key}-en`} class="doc-text" lang="en" dangerouslySetInnerHTML={{ __html: renderMarkdown(item.text.en) }} />,
      <div key={`${key}-pt`} class="doc-text" lang="pt-BR" dangerouslySetInnerHTML={{ __html: renderMarkdown(item.text.pt) }} />,
    ];
  }
  if (item.kind === 'code') {
    return (
      <div key={key}>
        {item.title && (
          <p class="doc-code-title">
            <T en={item.title.en} pt={item.title.pt} />
          </p>
        )}
        {codeBlock(item.lang, item.code, `${key}-code`)}
      </div>
    );
  }
  if (item.kind === 'html') {
    return [
      <div key={`${key}-en`} lang="en" dangerouslySetInnerHTML={{ __html: item.html.en }} />,
      <div key={`${key}-pt`} lang="pt-BR" dangerouslySetInnerHTML={{ __html: item.html.pt }} />,
    ];
  }
  const variants =
    typeof item.html === 'string'
      ? [{ lang: null, html: item.html }]
      : [
          { lang: 'en', html: item.html.en },
          { lang: 'pt-BR', html: item.html.pt },
        ];
  return variants.map((variant, index) => (
    <div class="demo" lang={variant.lang ?? undefined} key={`${key}-${index}`}>
      <div class="demo-stage" data-theme="dark" data-brand="signal">
        <div
          class={`demo-preview${item.layout === 'block' ? ' demo-plain' : ''}`}
          dangerouslySetInnerHTML={{ __html: preview(dedent(variant.html), variant.lang) }}
        />
      </div>
      {codeBlock('HTML', variant.html, `${key}-${index}-code`)}
    </div>
  ));
}

export interface UiBlocksProps {
  readonly blocks: readonly UiBlock[];
}

/** Render the UI documentation blocks. The pilot only ships inline examples, not the iframe showcase. */
export function UiBlocks({ blocks }: UiBlocksProps) {
  return <>{blocks.map((item, index) => block(item, index))}</>;
}
