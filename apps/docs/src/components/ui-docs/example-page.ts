import type { UiBlock } from '@site-data/ui';
import { dedent, suffixIds } from '@site-lib/ui-markdown';
import { ASSET_BASE, UI_STYLESHEETS } from '../../lib/ui-asset-paths.js';

/** An example block, inline or in an iframe. */
export type ExampleBlock = Extract<UiBlock, { kind: 'example' }>;

/** One language variant of an example's HTML. */
export interface ExampleVariant {
  readonly lang: string | undefined;
  readonly html: string;
}

/** HTML variants of an example, with Portuguese ids made unique. */
export function exampleVariants(block: ExampleBlock): readonly ExampleVariant[] {
  return typeof block.html === 'string'
    ? [{ lang: undefined, html: dedent(block.html) }]
    : [
        { lang: 'en', html: dedent(block.html.en) },
        { lang: 'pt-BR', html: suffixIds(dedent(block.html.pt)) },
      ];
}

const SYNC_SCRIPT = `(function () {
        var root = document.documentElement;
        function sync() {
          try {
            var lang = localStorage.getItem('tupik-lang') === 'pt-BR' ? 'pt-BR' : 'en';
            root.lang = lang;
            root.dataset.lang = lang;
            var theme = localStorage.getItem('tupik-theme');
            if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
          } catch (e) {}
        }
        sync();
        window.addEventListener('storage', sync);
      })();`;

const HEIGHT_SCRIPT = `(function () {
          if (window.parent === window) return;
          var last = 0;
          function report() {
            var height = Math.ceil(document.documentElement.scrollHeight);
            if (Math.abs(height - last) < 2) return;
            last = height;
            window.parent.postMessage({ type: 'tk-example-height', height: height }, location.origin);
          }
          new ResizeObserver(report).observe(document.documentElement);
          window.addEventListener('load', report);
        })();`;

/** Escapes a value before it is interpolated into a double-quoted HTML attribute. */
function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function links(hrefs: readonly string[] | undefined): string {
  return (hrefs ?? []).map((href) => `<link rel="stylesheet" href="${escapeAttribute(href)}" />`).join('\n    ');
}

function scripts(sources: readonly string[] | undefined): string {
  return (sources ?? [])
    .map((src) => `<script type="module" src="${escapeAttribute(src)}"></script>`)
    .join('\n    ');
}

/** Full document of one iframe example, matching the source site's template. */
export function exampleDocument(block: ExampleBlock): string {
  const variants = exampleVariants(block);
  const body = variants
    .map((variant) => `<div${variant.lang ? ` lang="${variant.lang}"` : ''}>${variant.html}</div>`)
    .join('\n    ');
  const css = UI_STYLESHEETS;
  const usesMask = variants.some((variant) => variant.html.includes('data-mask'));
  return `<!doctype html>
<html lang="en" data-lang="en" data-theme="dark" data-brand="signal">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Tupik UI example</title>
    <script>
      ${SYNC_SCRIPT}
    </script>
    ${links([...css, ...(block.styles ?? [])])}
    <style>
      html:not([data-lang='pt-BR']) [lang='pt-BR'], html[data-lang='pt-BR'] [lang='en'] { display: none !important; }
      body > [lang] { display: contents; }
    </style>
  </head>
  <body>
    ${body}
    <script src="${ASSET_BASE}/ui.js" defer></script>
    <script src="${ASSET_BASE}/data.min.js" defer></script>
    ${usesMask ? `<script src="${ASSET_BASE}/mask.min.js" defer></script>\n    ` : ''}<script src="${ASSET_BASE}/motion.js" defer></script>
    <script type="module" src="${ASSET_BASE}/charts.js"></script>
    ${scripts(block.scripts)}
    ${block.scroll ? '' : `<script>\n      ${HEIGHT_SCRIPT}\n    </script>`}
  </body>
</html>
`;
}
