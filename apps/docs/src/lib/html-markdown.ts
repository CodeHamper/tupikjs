/**
 * Converts the HTML the site renders into Markdown, one language at a time (no dependencies).
 * The pages carry both languages in the same document (`lang="en"` and `lang="pt-BR"` elements, one hidden by CSS),
 * so an element in the other language is dropped and the rest is read as written.
 * Supports what the docs articles use: headings, paragraphs, lists, tables, code blocks, callouts, links and
 * inline code, bold and italic. Controls and scripts (buttons, live regions, hidden nodes) never reach the output.
 */

export type MarkdownLang = 'en' | 'pt-BR';

export interface HtmlMarkdownOptions {
  readonly lang: MarkdownLang;
  /** Absolute URL of the page, used to resolve site paths (`/docs/x/`) and anchors (`#x`) in links. */
  readonly baseUrl?: string;
  /** Extra elements to leave out, besides controls, scripts and hidden nodes. */
  readonly skip?: (element: HtmlElement) => boolean;
}

export interface HtmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: HtmlNode[];
}

type HtmlNode = HtmlElement | string;

const VOID = new Set(['br', 'hr', 'img', 'input', 'wbr', 'meta', 'link', 'source', 'col']);
const RAW = new Set(['script', 'style']);
const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
    if (name.startsWith('#x') || name.startsWith('#X')) return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
    if (name.startsWith('#')) return String.fromCodePoint(Number.parseInt(name.slice(1), 10));
    return ENTITIES[name.toLowerCase()] ?? match;
  });
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const name = match[1];
    if (name !== undefined) attrs[name.toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/** A forgiving parser for the site's own server-rendered HTML: an unmatched closing tag is ignored. */
export function parseHtml(html: string): HtmlElement {
  const root: HtmlElement = { tag: '#root', attrs: {}, children: [] };
  const stack: HtmlElement[] = [root];
  const top = (): HtmlElement => stack[stack.length - 1] ?? root;
  const TAG = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG.exec(html)) !== null) {
    if (match.index > last) top().children.push(decodeEntities(html.slice(last, match.index)));
    last = TAG.lastIndex;
    const closing = match[1]?.toLowerCase();
    const opening = match[2]?.toLowerCase();
    if (closing !== undefined) {
      const at = stack.map((element) => element.tag).lastIndexOf(closing);
      if (at > 0) stack.length = at;
    } else if (opening !== undefined) {
      const source = match[3] ?? '';
      const element: HtmlElement = { tag: opening, attrs: parseAttrs(source.replace(/\/\s*$/, '')), children: [] };
      top().children.push(element);
      if (VOID.has(opening) || /\/\s*$/.test(source)) continue;
      if (RAW.has(opening)) {
        const end = html.toLowerCase().indexOf(`</${opening}`, last);
        const stop = end === -1 ? html.length : end;
        element.children.push(html.slice(last, stop));
        const close = html.indexOf('>', stop);
        last = TAG.lastIndex = close === -1 ? html.length : close + 1;
        continue;
      }
      stack.push(element);
    }
  }
  if (last < html.length) top().children.push(decodeEntities(html.slice(last)));
  return root;
}

const hasClass = (element: HtmlElement, name: string): boolean => (element.attrs['class'] ?? '').split(/\s+/).includes(name);

/** Text of a node as written, without any Markdown syntax (code blocks). */
function textOf(node: HtmlNode, keep: (element: HtmlElement) => boolean): string {
  if (typeof node === 'string') return node;
  if (!keep(node)) return '';
  if (node.tag === 'br') return '\n';
  return node.children.map((child) => textOf(child, keep)).join('');
}

const BLOCKS = new Set([
  'address', 'article', 'aside', 'blockquote', 'body', 'details', 'div', 'dl', 'dd', 'dt', 'figure', 'figcaption', 'footer',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'ul',
  '#root',
]);

const EXTENSION_LANG: Readonly<Record<string, string>> = {
  ts: 'ts', tsx: 'tsx', mts: 'ts', js: 'js', mjs: 'js', jsx: 'jsx', json: 'json', jsonc: 'jsonc', html: 'html', css: 'css',
  sh: 'sh', yml: 'yaml', yaml: 'yaml', toml: 'toml', md: 'md', sql: 'sql',
};

/** A run of backticks longer than any in the content, so the content never closes its own fence. */
function fence(code: string, min: number): string {
  const longest = Math.max(0, ...[...code.matchAll(/`+/g)].map((run) => run[0].length));
  return '`'.repeat(Math.max(min, longest + 1));
}

/** The Markdown of an HTML fragment (or of the children of a parsed element) in one language. Ends with a single newline; empty for no content. */
export function htmlToMarkdown(source: string | HtmlElement, options: HtmlMarkdownOptions): string {
  const { lang, baseUrl, skip } = options;

  const keep = (element: HtmlElement): boolean => {
    const { tag, attrs } = element;
    if (tag === 'script' || tag === 'style' || tag === 'button' || tag === 'template' || tag === 'svg') return false;
    if ('hidden' in attrs || attrs['aria-hidden'] === 'true' || 'data-pagefind-ignore' in attrs) return false;
    if (hasClass(element, 'visually-hidden')) return false;
    const elementLang = attrs['lang'];
    if (elementLang !== undefined && elementLang !== '' && elementLang !== lang) return false;
    return skip === undefined || !skip(element);
  };

  const resolve = (href: string): string => {
    if (baseUrl === undefined || /^[a-z][a-z0-9+.-]*:/i.test(href)) return href;
    try {
      return new URL(href, baseUrl).href;
    } catch {
      return href;
    }
  };

  const escapeText = (text: string): string => text.replace(/[\\`*_]/g, '\\$&');

  const inlineCode = (code: string): string => {
    const text = code.replace(/\s+/g, ' ');
    if (text.trim() === '') return '';
    const ticks = fence(text, 1);
    const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
    return `${ticks}${pad}${text}${pad}${ticks}`;
  };

  /** Wraps the content in a marker, keeping the spaces around it outside (`** x**` is not bold). */
  const wrap = (marker: string, content: string): string => {
    const inner = content.trim();
    if (inner === '') return content;
    const lead = /^\s/.test(content) ? ' ' : '';
    const trail = /\s$/.test(content) ? ' ' : '';
    return `${lead}${marker}${inner}${marker}${trail}`;
  };

  const inline = (nodes: readonly HtmlNode[]): string =>
    nodes
      .map((node): string => {
        if (typeof node === 'string') return escapeText(node.replace(/\s+/g, ' '));
        if (!keep(node)) return '';
        switch (node.tag) {
          case 'br':
            return '\n';
          case 'code':
          case 'kbd':
          case 'samp':
            return inlineCode(textOf(node, keep));
          case 'strong':
          case 'b':
            return wrap('**', inline(node.children));
          case 'em':
          case 'i':
            return wrap('*', inline(node.children));
          case 'a': {
            const text = inline(node.children).trim();
            const href = node.attrs['href'];
            if (text === '') return '';
            return href === undefined || href === '' ? text : `[${text}](${resolve(href)})`;
          }
          case 'img': {
            const alt = node.attrs['alt'] ?? '';
            return alt === '' ? '' : escapeText(alt);
          }
          default:
            return inline(node.children);
        }
      })
      .join('');

  /** Inline content on one line, for table cells, headings and list items. */
  const line = (nodes: readonly HtmlNode[]): string => inline(nodes).replace(/\s+/g, ' ').trim();

  /** Escapes a pipe for a table cell without doubling the backslashes `line()` already wrote: keep the run odd. */
  const escapeCell = (text: string): string =>
    text.replace(/(\\*)\|/g, (match, slashes: string) => (slashes.length % 2 === 0 ? `${slashes}\\|` : match));

  const isBlock = (node: HtmlNode): boolean => typeof node !== 'string' && BLOCKS.has(node.tag);

  /** The language of a code block: the extension of the file name in the caption, `sh` for a terminal line. */
  const codeLang = (pre: HtmlElement, caption: string): string => {
    const declared = /(?:^|\s)language-([\w-]+)/.exec(pre.attrs['class'] ?? '')?.[1];
    if (declared !== undefined) return declared;
    if ((pre.attrs['class'] ?? '').includes('terminal')) return 'sh';
    const extension = /\.([a-z0-9]+)$/i.exec(caption.trim())?.[1]?.toLowerCase();
    return extension === undefined ? '' : (EXTENSION_LANG[extension] ?? '');
  };

  const table = (element: HtmlElement): string => {
    const rows: HtmlElement[] = [];
    const collect = (node: HtmlElement): void => {
      for (const child of node.children) {
        if (typeof child === 'string' || !keep(child)) continue;
        if (child.tag === 'tr') rows.push(child);
        else if (child.tag !== 'table') collect(child);
      }
    };
    collect(element);
    const cells = (row: HtmlElement): string[] =>
      row.children
        .filter((cell): cell is HtmlElement => typeof cell !== 'string' && (cell.tag === 'td' || cell.tag === 'th') && keep(cell))
        .map((cell) => escapeCell(line(cell.children)));
    const body = rows.map(cells).filter((row) => row.length > 0);
    const head = body[0];
    if (head === undefined) return '';
    const width = Math.max(...body.map((row) => row.length));
    const format = (row: readonly string[]): string => `| ${Array.from({ length: width }, (_unused, i) => row[i] ?? '').join(' | ')} |`;
    return [format(head), format(Array.from({ length: width }, () => '---')), ...body.slice(1).map(format)].join('\n');
  };

  const list = (element: HtmlElement, depth: number): string => {
    const ordered = element.tag === 'ol';
    const indent = '  '.repeat(depth);
    let index = 0;
    const out: string[] = [];
    for (const item of element.children) {
      if (typeof item === 'string' || item.tag !== 'li' || !keep(item)) continue;
      index += 1;
      const nested = item.children.filter((child): child is HtmlElement => typeof child !== 'string' && (child.tag === 'ul' || child.tag === 'ol'));
      const own = item.children.filter((child) => !nested.includes(child as HtmlElement));
      out.push(`${indent}${ordered ? `${index}.` : '-'} ${line(own)}`);
      for (const child of nested) if (keep(child)) out.push(list(child, depth + 1));
    }
    return out.join('\n');
  };

  const blocks = (nodes: readonly HtmlNode[], caption = ''): string[] => {
    const out: string[] = [];
    let run: HtmlNode[] = [];
    const flush = (): void => {
      const text = inline(run).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
      if (text !== '') out.push(text);
      run = [];
    };
    for (const node of nodes) {
      if (typeof node === 'string' || !isBlock(node)) {
        // A wrapper that is not a block itself (`span`, a custom tag) may still hold blocks.
        if (typeof node !== 'string' && keep(node) && node.children.some(isBlock)) {
          flush();
          out.push(...blocks(node.children, caption));
        } else run.push(node);
        continue;
      }
      flush();
      if (!keep(node)) continue;
      const { tag } = node;
      if (/^h[1-6]$/.test(tag)) {
        const text = line(node.children);
        if (text !== '') out.push(`${'#'.repeat(Number(tag.slice(1)))} ${text}`);
      } else if (tag === 'pre') {
        const code = textOf(node, keep).replace(/^\n+|\s+$/g, '');
        if (code !== '') {
          const ticks = fence(code, 3);
          out.push(`${ticks}${codeLang(node, caption)}\n${code}\n${ticks}`);
        }
      } else if (tag === 'ul' || tag === 'ol') {
        const text = list(node, 0);
        if (text !== '') out.push(text);
      } else if (tag === 'table') {
        const text = table(node);
        if (text !== '') out.push(text);
      } else if (tag === 'hr') {
        out.push('---');
      } else if (tag === 'blockquote' || tag === 'aside') {
        const text = blocks(node.children).join('\n\n');
        if (text !== '') out.push(text.split('\n').map((row) => (row === '' ? '>' : `> ${row}`)).join('\n'));
      } else if (tag === 'figure') {
        const figcaption = node.children.find((child): child is HtmlElement => typeof child !== 'string' && child.tag === 'figcaption');
        const label = figcaption === undefined ? '' : line(figcaption.children);
        const hasCode = node.children.some((child) => typeof child !== 'string' && (child.tag === 'pre' || child.children.some((inner) => typeof inner !== 'string' && inner.tag === 'pre')));
        // The caption of a code figure is its file name: it picks the fence language instead of becoming a paragraph.
        out.push(...blocks(hasCode ? node.children.filter((child) => child !== figcaption) : node.children, label));
      } else {
        out.push(...blocks(node.children, caption));
      }
    }
    flush();
    return out;
  };

  const root = typeof source === 'string' ? parseHtml(source) : source;
  const text = blocks(root.children).join('\n\n');
  return text === '' ? '' : `${text}\n`;
}

/** The first element with a tag and class, in document order. */
export function findElement(root: HtmlElement, tag: string, className?: string): HtmlElement | undefined {
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    if (child.tag === tag && (className === undefined || hasClass(child, className))) return child;
    const found = findElement(child, tag, className);
    if (found !== undefined) return found;
  }
  return undefined;
}
