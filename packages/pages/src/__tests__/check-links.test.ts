import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { createPages, definePage } from '../index.js';
import type { Page } from '../index.js';
import { canonicalPath, checkLinks, fileOf } from '../prerender.js';
import type { HtmlFiles, StaticFile } from '../prerender.js';
import { clearPrerender } from '../prerender-registry.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp } from './build-fixture.js';

const html = (path: string, body: string, htmlFiles: HtmlFiles = 'directory'): StaticFile => ({
  path,
  file: fileOf(path, htmlFiles),
  body: `<!doctype html><html><body>${body}</body></html>`,
  contentType: 'text/html; charset=utf-8',
});

const message = (pages: readonly StaticFile[], options?: Parameters<typeof checkLinks>[1]): string => {
  try {
    checkLinks(pages, options);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return '';
};

describe('checkLinks', () => {
  it('accepts a link to a page that was rendered', () => {
    expect(() => checkLinks([html('/', '<a href="/about">about</a>'), html('/about', '<a href="/">home</a>')])).not.toThrow();
  });

  it('fails for a link to a page that was not rendered', () => {
    expect(message([html('/', '<a href="/missing">x</a>')])).toBe('tupik-pages: broken internal links (`checkLinks`):\n  / -> /missing (no such page)');
  });

  it('checks a fragment against the ids of its own page', () => {
    const page = html('/guide', '<h2 id="install">Install</h2><a href="#install">ok</a><a href="#usage">gone</a>');
    expect(message([page])).toBe('tupik-pages: broken internal links (`checkLinks`):\n  /guide -> #usage (no id "usage" on /guide)');
  });

  it('checks a fragment of another page against the ids of that page, with or without the slash', () => {
    const guide = html('/guide', "<h2 id='install'>Install</h2>");
    expect(() => checkLinks([guide, html('/', '<a href="/guide#install">a</a><a href="/guide/#install">b</a>')])).not.toThrow();
    expect(message([guide, html('/', '<a href="/guide#usage">a</a><a href="/guide/#setup">b</a>')])).toBe(
      'tupik-pages: broken internal links (`checkLinks`):\n  / -> /guide#usage (no id "usage" on /guide)\n  / -> /guide/#setup (no id "setup" on /guide)',
    );
  });

  it('tells a missing page from a missing id, even when the link carries a fragment', () => {
    expect(message([html('/', '<a href="/nowhere#top-section">x</a>')])).toContain('/ -> /nowhere#top-section (no such page)');
  });

  it('matches a page under either trailing slash policy', () => {
    const links = '<a href="/about">a</a><a href="/about/">b</a><a href="/">c</a>';
    expect(() => checkLinks([html('/', links), html('/about', '')])).not.toThrow();
    expect(() => checkLinks([html('/', links), html('/about/', '')])).not.toThrow();
  });

  it('matches the output file of a page in both layouts', () => {
    expect(() => checkLinks([html('/', '<a href="/about/index.html">a</a>'), html('/about', '')])).not.toThrow();
    expect(() => checkLinks([html('/', '<a href="/about.html#team">a</a>', 'file'), html('/about', '<p id="team"></p>', 'file')])).not.toThrow();
    expect(message([html('/', '<a href="/about.html">a</a>'), html('/about', '')])).toContain('/ -> /about.html (no such page)');
  });

  it('ignores other origins, other schemes and relative links', () => {
    const body = [
      'http://x.dev/a',
      'https://x.dev/a',
      'mailto:a@x.dev',
      'tel:+5511999999999',
      'data:text/plain,hi',
      'javascript:void(0)',
      '//cdn.x.dev/lib',
      'sibling',
      '../up',
      '?page=2',
    ]
      .map((href) => `<a href="${href}">x</a>`)
      .join('');
    expect(() => checkLinks([html('/', body)])).not.toThrow();
  });

  it('ignores a link to an asset, whatever its extension', () => {
    const files = ['css', 'js', 'png', 'xml', 'txt', 'svg', 'ico', 'woff2', 'json', 'webmanifest'].map((extension) => `/assets/app.${extension}`);
    const body = files.map((href) => `<link href="${href}"><a href="${href}?v=1#x">x</a>`).join('');
    expect(() => checkLinks([html('/', body)])).not.toThrow();
  });

  it('checks a link to an .html or .md file against the files of the build', () => {
    const markdown: StaticFile = { path: '/llms/docs/intro.md', file: 'llms/docs/intro.md', body: '# Intro', contentType: 'text/markdown' };
    expect(() => checkLinks([html('/', '<a href="/llms/docs/intro.md">md</a>'), markdown])).not.toThrow();
    expect(message([html('/', '<a href="/llms/docs/other.md">md</a>'), markdown])).toContain('/ -> /llms/docs/other.md (no such page)');
  });

  it('drops the query string before looking for the page and the id', () => {
    const pages = [html('/', '<a href="/search?q=a&amp;b=1#results">a</a><a href="/gone?x=1">b</a>'), html('/search', '<ol id="results"></ol>')];
    expect(message(pages)).toBe('tupik-pages: broken internal links (`checkLinks`):\n  / -> /gone?x=1 (no such page)');
  });

  it('reads entities and percent-encoding in a link and in an id', () => {
    const pages = [html('/', '<a href="/caf%C3%A9#a&amp;b">a</a><a href="#caf%C3%A9">b</a><i id="café"></i>'), html('/café', '<p id="a&amp;b"></p>')];
    expect(() => checkLinks(pages)).not.toThrow();
  });

  it('accepts an empty fragment and #top, which every document has', () => {
    expect(() => checkLinks([html('/', '<a href="#">a</a><a href="#top">b</a><a href="/#">c</a>')])).not.toThrow();
  });

  it('reads only attributes of tags, not text, comments, scripts or styles', () => {
    const body = [
      '<!-- <a href="/commented"> -->',
      '<script>const a = \'<a href="/scripted">\';</script>',
      '<style>a[href="/styled"] { color: red }</style>',
      '<pre>href="/quoted"</pre>',
      '<a data-href="/data" title=">" href="/real">x</a>',
    ].join('');
    expect(message([html('/', body)])).toBe('tupik-pages: broken internal links (`checkLinks`):\n  / -> /real (no such page)');
  });

  const GONE = '<a href="/gone">x</a>';
  const gone = 'tupik-pages: broken internal links (`checkLinks`):\n  / -> /gone (no such page)';

  it.each([
    '<svg><defs><style/></defs></svg>',
    '<svg><title/></svg>',
    '<svg><script/></svg>',
    '<math><style/></math>',
    '<svg><style/>',
    '<svg><title/><g>',
    '<svg><style></svg>',
    '<svg><desc><p>a</p></desc><style/></svg>',
    "<svg><![CDATA[it's]]></svg>",
    "<p title=it's>",
    '<p a"b>',
    '<p a "b>',
    '<!x a="b>',
    '<?x a="b>',
    '<p><![CDATA[a>',
    '</p ">',
    "<?xml it's ?>",
    "<!x it's>",
    '<!-->',
    '<!-- a --!>',
    '<script>a</script x>',
    '<script>"</scripts>"</script>',
  ])('reads the links and ids after %s', (before) => {
    expect(message([html('/', before + GONE)])).toBe(gone);
    expect(message([html('/', `${before}<h2 id="sec">S</h2>`), html('/b', '<a href="/#sec">x</a>')])).toBe('');
  });

  it.each([
    ['a script closed by its whole name only', `<script></scripts>${GONE}</script>`],
    ['a style closed by its whole name only', `<style></style-x>${GONE}</style>`],
    ['a style in HTML, where "/>" closes nothing', `<style/>${GONE}</style>`],
    ['a style in the HTML of a foreignObject', `<svg><foreignObject><style/>${GONE}</style></foreignObject></svg>`],
    ['a style in the HTML of a desc', `<svg><desc><style/>${GONE}</style></desc></svg>`],
    ['a style after a drawing closed by "/>"', `<svg/><style/>${GONE}</style>`],
    ['a textarea', `<textarea>${GONE}</textarea>`],
    ['a title', `<title>${GONE}</title>`],
    ['CDATA in a drawing', `<svg><![CDATA[a > b ${GONE}]]></svg>`],
    ['a comment without an end', `<!--${GONE}`],
    ['a script without an end', `<script>${GONE}`],
    ['a quoted value without an end', `<a title='${GONE}`],
    ['a base', '<base href="/gone">'],
  ])('reads no link in %s', (_, body) => {
    expect(message([{ ...html('/', ''), body }])).toBe('');
  });

  it('takes the first of a repeated attribute, and a bare value up to the space or ">"', () => {
    expect(message([html('/', '<i id=a id=b></i><a href="#a">x</a><a href="#b">y</a><a href="/" href="/gone">z</a>')])).toBe(
      'tupik-pages: broken internal links (`checkLinks`):\n  / -> #b (no id "b" on /)',
    );
    expect(message([html('/', '<a href=/about/>x</a>'), html('/about', '')])).toBe('');
    expect(message([html('/', '<a href = /gone/>x</a>')])).toContain('/ -> /gone/ (no such page)');
  });

  it('keeps linear time on markup that is cut short, a long base and a long run of dots', () => {
    const many = 200_000;
    const started = process.cpuUsage();
    for (const body of ['<!--'.repeat(many), '<a' + '!'.repeat(many), '<a' + '""'.repeat(many), '<a "'.repeat(many), '<svg><style/>'.repeat(many), '<svg><style></svg>'.repeat(many), '<a b= '.repeat(many)]) {
      expect(() => checkLinks([{ ...html('/', ''), body }], { base: '/' + '/'.repeat(many) + 'x' })).not.toThrow();
    }
    expect(canonicalPath('/' + '.'.repeat(many) + '/x/')).toBe('/' + '.'.repeat(many) + '/x');
    expect(fileOf('/a' + '/'.repeat(many) + 'b//')).toBe('a' + '/'.repeat(many) + 'b/index.html');
    const { user, system } = process.cpuUsage(started);
    expect((user + system) / 1000).toBeLessThan(5_000);
  });

  it('tells a file from a page by the dot of its last segment', () => {
    for (const path of ['/a.txt', '/a.txt/', '/.well', '/v1.2/a.b']) expect(canonicalPath(path, 'always')).toBe(path);
    expect(['/v1.2/a', '/a.', '/a.b//'].map((path) => canonicalPath(path, 'always'))).toEqual(['/v1.2/a/', '/a./', '/a.b//']);
  });

  it('lists each pair once, sorted by page and then by link', () => {
    const pages = [
      html('/b', '<a href="/z">1</a><a href="/a-gone">2</a><a href="/z">3</a>'),
      html('/a', '<a href="#x">1</a><a href="/z">2</a><a href="#x">3</a>'),
    ];
    expect(message(pages)).toBe(
      [
        'tupik-pages: broken internal links (`checkLinks`):',
        '  /a -> #x (no id "x" on /a)',
        '  /a -> /z (no such page)',
        '  /b -> /a-gone (no such page)',
        '  /b -> /z (no such page)',
      ].join('\n'),
    );
  });

  it('reads no links from a file that is not HTML', () => {
    const text: StaticFile = { path: '/llms.txt', file: 'llms.txt', body: '<a href="/gone">', contentType: 'text/plain' };
    const bytes: StaticFile = { path: '/og.png', file: 'og.png', body: new Uint8Array([1]), contentType: 'image/png' };
    expect(() => checkLinks([text, bytes])).not.toThrow();
  });

  it('takes links under the base of the site as links to its pages', () => {
    const pages = [html('/', '<a href="/site/about#team">a</a><a href="/site/">b</a><a href="/site/gone">c</a>'), html('/about', '<p id="team"></p>')];
    expect(message(pages, { base: '/site/' })).toBe('tupik-pages: broken internal links (`checkLinks`):\n  / -> /site/gone (no such page)');
  });

  it('accepts a link to a page route that is rendered per request, without checking its fragment', () => {
    const pages = [html('/', '<a href="/users/7#bio">a</a><a href="/files/a/b">b</a><a href="/search">c</a><a href="/users">d</a>')];
    expect(message(pages, { routes: ['/users/:id', '/files/*rest', '/search'] })).toBe(
      'tupik-pages: broken internal links (`checkLinks`):\n  / -> /users (no such page)',
    );
  });
});

const page = (body: string): Page => definePage({ access: 'public', prerender: true, component: () => h('main', { dangerouslySetInnerHTML: { __html: body } }) });

function app(pages: Readonly<Record<string, Page>>): () => FixtureApp {
  return () => {
    const module = createPages({ pages });
    return createApp({ authenticate: () => null }).register(module).notFound(module.notFound);
  };
}

const exists = (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false,
  );

describe('tupikPages({ checkLinks })', () => {
  let built: BuiltSite | undefined;
  afterEach(async () => {
    await built?.remove();
    built = undefined;
    clearPrerender();
  });

  it('writes the site when every internal link has a target', async () => {
    built = await buildSite(
      { checkLinks: true },
      { app: app({ '/pages/index.tsx': page('<a href="/about#team">about</a>'), '/pages/about.tsx': page('<h2 id="team">Team</h2>') }) },
    );
    expect(await readFile(join(built.out, 'client', 'index.html'), 'utf8')).toContain('href="/about#team"');
    expect(await readFile(join(built.out, 'client', 'about', 'index.html'), 'utf8')).toContain('id="team"');
  });

  it('fails the build before any page is written', async () => {
    const failure: unknown = await buildSite(
      { checkLinks: true },
      { app: app({ '/pages/index.tsx': page('<a href="/about#crew">about</a><a href="/gone">gone</a>'), '/pages/about.tsx': page('<h2 id="team">Team</h2>') }) },
    ).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    built = { ...failedOut(failure), logs: [] };
    expect((failure as Error).message).toBe(
      'tupik-pages: broken internal links (`checkLinks`):\n  / -> /about#crew (no id "crew" on /about)\n  / -> /gone (no such page)',
    );
    expect(await exists(join(built.out, 'client', 'index.html'))).toBe(false);
    expect(await exists(join(built.out, 'client', 'about', 'index.html'))).toBe(false);
  });

  it('accepts a link to a page that is rendered per request', async () => {
    const dynamic = definePage({ access: 'public', component: () => h('p', null, 'user') });
    built = await buildSite({ checkLinks: true }, { app: app({ '/pages/index.tsx': page('<a href="/users/7">u</a>'), '/pages/users/[id].tsx': dynamic }) });
    expect(await exists(join(built.out, 'client', 'index.html'))).toBe(true);
  });

  it('checks nothing by default', async () => {
    built = await buildSite({}, { app: app({ '/pages/index.tsx': page('<a href="/gone">gone</a>') }) });
    expect(await exists(join(built.out, 'client', 'index.html'))).toBe(true);
  });
});
