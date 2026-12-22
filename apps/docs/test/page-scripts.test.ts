import { describe, expect, it } from 'vitest';
import { uiDocs } from '@site-data/ui';
import { CODE_SCROLL_SCRIPT, NAV_REVEAL_SCRIPT } from '@site-lib/scripts';
import { BLOCKS, TEMPLATES } from '@site-lib/ui-assets';
import { SEARCH_SHORTCUT_SCRIPT } from '../src/components/shell/search-shortcut-script.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import docsPage from '../src/pages/docs/[slug].js';
import docsLayout from '../src/pages/docs/_layout.js';
import catalogPage from '../src/pages/ui/components/index.js';
import uiHomePage from '../src/pages/ui/index.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';

const app = createSite(
  {
    '/pages/_layout.tsx': layout,
    '/pages/_404.tsx': notFoundPage,
    '/pages/docs/[slug].tsx': docsPage,
    '/pages/docs/_layout.tsx': docsLayout,
    '/pages/ui/index.tsx': uiHomePage,
    '/pages/ui/components/index.tsx': catalogPage,
    '/pages/ui/docs/[slug].tsx': uiDocPage,
  },
  {},
);
const get = async (path: string): Promise<Response> => app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
const htmlOf = async (path: string): Promise<string> => (await get(path)).text();

describe('search shortcut', () => {
  type Key = Readonly<Record<string, unknown>>;
  function page({ platform = 'Linux x86_64', modal = false, visible = true, inMain = false } = {}) {
    let listener: (event: Key) => void = () => undefined;
    const calls: string[] = [];
    const field = (name: string) => ({ focus: () => calls.push(`focus ${name}`), select: () => undefined, getClientRects: () => (visible ? [{}] : []) });
    const document = {
      addEventListener: (_type: string, run: typeof listener) => void (listener = run),
      querySelector: (selector: string) => {
        if (selector === 'dialog:modal') return modal ? {} : null;
        if (selector.includes('data-menu-toggle')) return { click: () => calls.push('open menu') };
        if (selector.startsWith('main ')) return inMain ? field('main') : null;
        return field('header');
      },
    };
    new Function('document', 'navigator', SEARCH_SHORTCUT_SCRIPT)(document, { platform });
    return (key: string, event: Key = {}) => {
      calls.length = 0;
      let prevented = false;
      listener({ key, target: { closest: () => null }, preventDefault: () => void (prevented = true), ...event });
      expect(prevented, key).toBe(calls.length > 0);
      return [...calls];
    };
  }
  const inField = { target: { closest: () => ({}) } };

  it('focuses the search with / and with Ctrl+K, or Cmd+K on Apple systems', () => {
    const press = page();
    expect(press('/')).toEqual(['focus header']);
    expect(press('k', { ctrlKey: true })).toEqual(['focus header']);
    expect(press('K', { ctrlKey: true })).toEqual(['focus header']);
    expect(press('k', { metaKey: true })).toEqual([]);
    const mac = page({ platform: 'MacIntel' });
    expect(mac('k', { metaKey: true })).toEqual(['focus header']);
    expect(mac('k', { ctrlKey: true })).toEqual([]);
  });

  it('leaves / to a field being typed in, and other keys alone', () => {
    const press = page();
    expect(press('/', inField)).toEqual([]);
    expect(press('k', { ...inField, ctrlKey: true })).toEqual(['focus header']);
    for (const [key, event] of [['k', {}], ['/', { ctrlKey: true }], ['k', { ctrlKey: true, shiftKey: true }], ['k', { ctrlKey: true, altKey: true }], ['k', { ctrlKey: true, defaultPrevented: true }]] as const) {
      expect(press(key, event), key).toEqual([]);
    }
  });

  it('opens the menu that holds the search, prefers the one in the content, and waits behind a modal', () => {
    expect(page({ visible: false })('/')).toEqual(['open menu', 'focus header']);
    expect(page({ inMain: true })('/')).toEqual(['focus main']);
    expect(page({ modal: true })('k', { ctrlKey: true })).toEqual([]);
  });

  it('is on every page, and no page of the site gives Ctrl+K to a demo', async () => {
    for (const path of ['/docs/support/', '/ui/', '/ui/components/', '/ui/docs/command-palette/', '/does-not-exist/']) {
      const html = await htmlOf(path);
      expect(html.split(SEARCH_SHORTCUT_SCRIPT).length, path).toBe(2);
      expect(html, path).not.toMatch(/<[a-z][^>]*\sdata-hotkey="mod\+k"/);
    }
  });
});

describe('side menu', () => {
  it('scrolls to the current page on load and when the drawer opens, and only when it does not fit', () => {
    function menu(scrollHeight: number, inDrawer = false) {
      const listeners: (() => void)[] = [];
      const drawer = { open: false, addEventListener: (_type: string, run: () => void) => void listeners.push(run) };
      const visible = (): boolean => !inDrawer || drawer.open;
      const link = { offsetHeight: 30, getClientRects: () => (visible() ? [{}] : []), getBoundingClientRect: () => ({ top: 1050 - box.scrollTop }) };
      const box = {
        scrollTop: 0,
        scrollHeight,
        get clientHeight() {
          return visible() ? 700 : 0;
        },
        querySelector: () => link,
        getBoundingClientRect: () => ({ top: 90 }),
        closest: () => (inDrawer ? drawer : null),
      };
      new Function('document', NAV_REVEAL_SCRIPT)({ querySelectorAll: () => [box] });
      return { box, open: () => ((drawer.open = true), listeners.forEach((run) => run())) };
    }
    expect(menu(1500).box.scrollTop).toBe(1050 - 90 - (700 - 30) / 2);
    expect(menu(700).box.scrollTop).toBe(0);
    const drawer = menu(1500, true);
    expect(drawer.box.scrollTop).toBe(0);
    drawer.open();
    expect(drawer.box.scrollTop).toBe(625);
  });

  it('has its box and one current link in the sidebar and in the drawer', async () => {
    expect((await htmlOf('/ui/docs/tree/')).match(/<(aside|nav)[^>]*\sdata-nav-scroll/g)).toHaveLength(2);
    expect((await htmlOf('/docs/support/')).match(/<nav[^>]*\sdata-nav-scroll/g)).toHaveLength(1);
  });
});

describe('scrolling code blocks', () => {
  function block(width: number, lang = 'en') {
    const attrs = new Map<string, string>();
    const pre = {
      tagName: 'PRE',
      scrollWidth: width,
      clientWidth: 600,
      scrollHeight: 100,
      clientHeight: 100,
      closest: () => ({ querySelector: () => ({ textContent: 'HTML' }) }),
      hasAttribute: (name: string) => attrs.has(name),
      setAttribute: (name: string, value: string) => void attrs.set(name, value),
      removeAttribute: (name: string) => void attrs.delete(name),
      toggleAttribute: (name: string, on: boolean) => void (on ? attrs.set(name, '') : attrs.delete(name)),
    };
    let resize: () => void = () => undefined;
    class ResizeObserver {
      constructor(run: (entries: readonly { target: unknown }[]) => void) {
        resize = () => run([{ target: pre }]);
      }
      observe(): void {
        resize();
      }
    }
    const document = { activeElement: null as unknown, documentElement: { getAttribute: () => lang }, querySelectorAll: () => [pre] };
    new Function('window', 'document', 'ResizeObserver', CODE_SCROLL_SCRIPT)({ ResizeObserver }, document, ResizeObserver);
    return { pre, attrs, document, resize: (next: number) => ((pre.scrollWidth = next), resize()) };
  }

  it('makes a block that scrolls focusable and names it in the language of the page', () => {
    const { attrs } = block(900);
    expect(Object.fromEntries(attrs)).toMatchObject({ tabindex: '0', role: 'group', 'aria-label': 'HTML code', 'data-aria-en': 'HTML code', 'data-aria-pt': 'Código HTML' });
    expect(block(900, 'pt-BR').attrs.get('aria-label')).toBe('Código HTML');
  });

  it('adds nothing to a block that fits, and follows its size', () => {
    const { attrs, resize, document, pre } = block(600);
    expect(attrs.size).toBe(0);
    resize(900);
    expect(attrs.get('tabindex')).toBe('0');
    // The focus is not taken away from someone reading the block.
    document.activeElement = pre;
    resize(600);
    expect(attrs.get('tabindex')).toBe('0');
    document.activeElement = null;
    resize(600);
    expect(attrs.size).toBe(0);
  });

  it('leaves the decision to the script: the code blocks of the site have no fixed tabindex', async () => {
    expect(await htmlOf('/docs/support/')).not.toMatch(/<pre[^>]*\stabindex/);
  });
});

describe('roles and names', () => {
  /** Every live example: pages, blocks and templates. */
  async function documents(): Promise<readonly (readonly [string, string])[]> {
    const paths = ['/ui/', '/ui/components/', ...uiDocs.map((doc) => `/ui/docs/${doc.slug}/`)];
    const files = [...Object.entries(BLOCKS), ...Object.entries(TEMPLATES)].filter(([name]) => name.endsWith('.html'));
    return [...(await Promise.all(paths.map(async (path) => [path, await htmlOf(path)] as const))), ...files.map(([name, file]) => [name, String(file.body)] as const)];
  }

  it('keeps the list role of the lists, names every progress bar and focusable code, and puts no name on a plain div', async () => {
    const wrong: string[] = [];
    for (const [where, html] of await documents()) {
      for (const [tag] of html.matchAll(/<(?:ol|ul)\b[^>]*\srole="log"[^>]*>/g)) wrong.push(`${where}: ${tag}`);
      for (const [tag] of html.matchAll(/<[a-z][^>]*\srole="progressbar"[^>]*>/g)) if (!/\saria-label(ledby)?="[^"]/.test(tag)) wrong.push(`${where}: ${tag}`);
      // An example written with its own tabindex is skipped by CODE_SCROLL_SCRIPT, so it brings its own role and name.
      if (where.startsWith('/')) for (const [tag] of html.matchAll(/<pre\b[^>]*\stabindex="0"[^>]*>/g)) if (!/\srole="(group|region)"/.test(tag) || !/\saria-label="[^"]/.test(tag)) wrong.push(`${where}: ${tag}`);
      if (where.startsWith('/')) for (const [tag] of html.matchAll(/<div\b[^>]*\saria-busy="true"[^>]*>/g)) if (/\saria-label=/.test(tag) && !/\srole=/.test(tag)) wrong.push(`${where}: ${tag}`);
    }
    expect(wrong).toEqual([]);
  });

  it('shows the conversation as a list inside a named log', async () => {
    for (const path of ['/ui/docs/chat/', '/ui/components/']) {
      const html = await htmlOf(path);
      const lists = html.match(/<ol class="chat\b/g) ?? [];
      expect(lists.length, path).toBeGreaterThan(0);
      expect(html.match(/<div role="log" aria-label="[^"]+">\s*<ol class="chat\b/g), path).toHaveLength(lists.length);
    }
  });
});

describe('404 page', () => {
  it('offers the search and the way to the main parts of the site, in both languages', async () => {
    const res = await get('/does-not-exist/');
    expect(res.status).toBe(404);
    const html = await res.text();
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    expect(main).not.toMatch(/pilot/i);
    expect(main).toContain('Page not found');
    expect(main).toContain('Página não encontrada');
    expect(main).toContain('data-island="search-docs"');
    for (const href of ['/', '/docs/', '/ui/docs/getting-started/', '/ui/components/', '/packages/']) expect(main, href).toContain(`href="${href}"`);
    // Two searches on the page: no id is repeated.
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
