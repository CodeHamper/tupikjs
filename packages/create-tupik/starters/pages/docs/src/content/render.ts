import { escapeHtml } from '@tupik/pages';
import { renderMarkdownWithToc } from '@tupik/pages/content';
import type { MarkdownHeading } from '@tupik/pages/content';

// Opening fence: the language, then an optional `file=<path>` label (```ts file=src/app.ts).
const OPENING_FENCE = /^```([\w-]*)(?:[ \t]+file=(\S+))?[ \t]*$/;
const CLOSING_FENCE = /^```[ \t]*$/;
const CALLOUT = /<blockquote><p>\[!(NOTE|TIP|WARNING)\]\s*([\s\S]*?)<\/blockquote>/g;
const CALLOUT_TONE = { NOTE: 'info', TIP: 'success', WARNING: 'warning' } as const;
const CALLOUT_TITLE = { NOTE: 'Note', TIP: 'Tip', WARNING: 'Warning' } as const;

/** Takes the `file=` labels off the fence lines; they come back in document order, one per code block. */
function takeFileLabels(body: string): { source: string; labels: string[] } {
  const labels: string[] = [];
  const out: string[] = [];
  let open = false;
  for (const line of body.split('\n')) {
    if (!open) {
      const opening = OPENING_FENCE.exec(line);
      if (opening !== null) {
        labels.push(opening[2] ?? '');
        out.push('```' + (opening[1] ?? ''));
        open = true;
        continue;
      }
    } else if (CLOSING_FENCE.test(line)) {
      open = false;
    }
    out.push(line);
  }
  return { source: out.join('\n'), labels };
}

/** Wraps each code block in the `code-block` frame: its file label (or language) and a copy button on top. `tabindex` lets the keyboard scroll it. */
function codeBlocks(html: string, labels: readonly string[]): string {
  let index = 0;
  return html.replace(/<pre><code([^>]*)>([\s\S]*?)<\/code><\/pre>/g, (_match, attrs: string, code: string) => {
    const label = labels[index] ?? '';
    index += 1;
    const title = label !== '' ? label : (/language-([\w-]+)/.exec(attrs)?.[1] ?? 'Code');
    const header = `<div class="code-block-header"><span>${escapeHtml(title)}</span><button type="button" data-copy>Copy</button></div>`;
    return `<div class="code-block">${header}<pre tabindex="0"><code${attrs}>${code}</code></pre></div>`;
  });
}

/** `> [!NOTE]`, `> [!TIP]` and `> [!WARNING]` become alerts. */
function callouts(html: string): string {
  return html.replace(CALLOUT, (_match, kind: keyof typeof CALLOUT_TONE, rest: string) => {
    const tone = CALLOUT_TONE[kind];
    return `<div class="alert alert-${tone}"><div><p class="alert-title">${CALLOUT_TITLE[kind]}</p><div class="alert-body"><p>${rest}</div></div></div>`;
  });
}

/** Tables scroll sideways on small screens instead of pushing the page wider. */
function tables(html: string): string {
  return html.replace(/<table>/g, '<div class="table-wrap" tabindex="0" role="group" aria-label="Table"><table class="table">').replace(/<\/table>/g, '</table></div>');
}

/** Body to HTML with the built-in renderer (it escapes raw HTML), then the blocks this site styles itself. */
export function renderDoc(body: string): { html: string; toc: readonly MarkdownHeading[] } {
  const { source, labels } = takeFileLabels(body);
  const rendered = renderMarkdownWithToc(source, { headingIds: true });
  return { html: tables(callouts(codeBlocks(rendered.html, labels))), toc: rendered.toc };
}
