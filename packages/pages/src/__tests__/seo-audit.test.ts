import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { auditSeo, createPages, definePage } from '../index.js';
import type { PageHead, SeoAuditOptions, SeoRule, StaticFile } from '../index.js';
import { clearPrerender } from '../prerender-registry.js';
import { tupikPages } from '../vite.js';
import type { TupikPagesOptions } from '../vite.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp } from './build-fixture.js';

const DESCRIPTION = '<meta name="description" content="What the page is about">';

interface Parts {
  readonly html?: string;
  readonly title?: string;
  readonly description?: string;
  readonly head?: string;
  readonly body?: string;
}

/** A page with no findings, with the parts a test changes. */
const doc = ({ html = '<html lang="en">', title = '<title>Page</title>', description = DESCRIPTION, head = '', body = '<h1>Page</h1>' }: Parts = {}, path = '/'): StaticFile => ({
  path,
  file: path === '/' ? 'index.html' : `${path.slice(1)}/index.html`,
  body: `<!doctype html>${html}<head><meta charset="utf-8">${title}${description}${head}</head><body>${body}</body></html>`,
  contentType: 'text/html; charset=utf-8',
});

/** The messages of one rule for one page. */
const found = (rule: SeoRule, parts: Parts): string[] =>
  auditSeo([doc(parts)])
    .filter((finding) => finding.rule === rule)
    .map((finding) => finding.message);

const og = (property: string, content: string): string => `<meta property="og:${property}" content="${content}">`;
const ld = (json: string): string => `<script type="application/ld+json">${json}</script>`;
const OG = og('title', 'Page') + og('description', 'About') + og('image', 'https://x.dev/og.png');

describe('auditSeo rules', () => {
  it('finds nothing in a complete page', () => {
    const head = `<link rel="canonical" href="https://x.dev/">${OG}${og('url', 'https://x.dev/')}${ld('{"@context":"https://schema.org","@type":"WebSite"}')}`;
    expect(auditSeo([doc({ head, body: '<h1>Page</h1><h2>Part</h2><img src="/a.png" alt="A"><a href="/">home</a>' })])).toEqual([]);
  });

  it('title: one, not empty, and not the one of an SVG', () => {
    expect(found('title', { title: '' })).toEqual(['the page has no <title>']);
    expect(found('title', { title: '<title> </title>' })).toEqual(['<title> is empty']);
    expect(found('title', { title: '<title>A</title><title>B</title>' })).toEqual(['the page has 2 <title> tags; keep one']);
    expect(found('title', { body: '<h1>P</h1><svg><title>Icon</title></svg>' })).toEqual([]);
    expect(found('title', { title: '', body: '<svg><title>Icon</title></svg>' })).toEqual(['the page has no <title>']);
    expect(found('title', { title: '', head: '<svg/><title>Page</title>' })).toEqual([]);
  });

  it('description: one, not empty', () => {
    expect(found('description', { description: '' })).toEqual(['the page has no meta description']);
    expect(found('description', { description: '<meta name="description" content="">' })).toEqual(['meta description is empty']);
    expect(found('description', { description: DESCRIPTION + DESCRIPTION })).toEqual(['the page has 2 meta description tags; keep one']);
    expect(found('description', { description: "<META content='Text' NAME=Description>" })).toEqual([]);
  });

  it('lang: a language tag on <html>', () => {
    expect(found('lang', { html: '<html>' })).toEqual(['<html> has no lang']);
    expect(found('lang', { html: '<html lang="">' })[0]).toContain('is not a language tag');
    expect(found('lang', { html: '<html lang="pt_BR">' })[0]).toContain('"pt_BR" is not a language tag');
    expect(found('lang', { html: '<html class="a" lang="pt-BR">' })).toEqual([]);
  });

  it('h1: exactly one', () => {
    expect(found('h1', { body: '<h2>Part</h2>' })).toEqual(['the page has no <h1>']);
    expect(found('h1', { body: '<h1>A</h1><h1>B</h1>' })).toEqual(['the page has 2 <h1> headings; keep one']);
    expect(found('h1', { body: '<h1>A</h1><!-- <h1>B</h1> --><template><h1>C</h1></template><script>"<h1>D</h1>"</script>' })).toEqual([]);
  });

  it('heading-order: no skipped level on the way down', () => {
    expect(found('heading-order', { body: '<h1>A</h1><h3>Deep <em>part</em></h3><h4>ok</h4>' })).toEqual(['<h3> "Deep part" comes after <h1>; a level is skipped']);
    expect(found('heading-order', { body: '<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>' })).toEqual([]);
    expect(found('heading-order', { body: '<h2>Menu</h2><h1>A</h1>' })).toEqual([]);
  });

  it('img-alt: present, and empty is allowed', () => {
    expect(found('img-alt', { body: '<img src="/a.png">' })).toEqual(['<img src="/a.png"> has no alt; use alt="" for a decorative image']);
    expect(found('img-alt', { body: '<img src="/a.png" alt=""><img alt src="/b.png"><img src="/c.png" title="a > b" alt="C"/>' })).toEqual([]);
    expect(found('img-alt', { body: '<img src="/a.png" data-alt="x">' })).toHaveLength(1);
  });

  it('canonical: one valid address, the same as og:url', () => {
    const canonical = (href: string): string => `<link rel="canonical" href="${href}">`;
    expect(found('canonical', { head: canonical('https://x.dev/a') + canonical('https://x.dev/b') })).toEqual(['the page has 2 canonical links; keep one']);
    for (const href of ['', 'about', '//x.dev/a', 'ftp://x.dev/', '/&#9;/[', '/&#9;/y.dev/a', '/\\y.dev']) {
      expect(found('canonical', { head: canonical(href) })[0]).toContain('is not an http(s) URL');
      expect(found('canonical', { head: canonical(href) + og('url', 'https://x.dev/a') })[0]).toContain('is not an http(s) URL');
    }
    expect(found('canonical', { head: canonical('https://x.dev/a') + og('url', 'https://x.dev/b') })).toEqual([
      'canonical "https://x.dev/a" and og:url "https://x.dev/b" are different addresses',
    ]);
    expect(found('canonical', { head: canonical('/a') + og('url', 'https://x.dev/a') })).toEqual([]);
    expect(found('canonical', { head: canonical('https://x.dev') + og('url', 'https://x.dev/') })).toEqual([]);
    expect(found('canonical', {})).toEqual([]);
  });

  it('open-graph: complete when the page has any of it', () => {
    expect(found('open-graph', { head: og('title', 'A') })).toEqual([
      'the page has Open Graph tags but no og:description',
      'the page has Open Graph tags but no og:image',
    ]);
    expect(found('open-graph', { head: og('title', '') + og('description', 'B') + og('image', 'https://x.dev/a.png') })).toEqual(['the page has Open Graph tags but no og:title']);
    expect(found('open-graph', { head: og('title', 'A') + og('description', 'B') + og('image', '/og.png') })).toEqual(['og:image "/og.png" is not an absolute http(s) URL']);
    expect(found('open-graph', { head: '<meta name="twitter:title" property="og:title" content="A">' })).toEqual([
      'the page has Open Graph tags but no og:description',
      'the page has Open Graph tags but no og:image',
    ]);
    expect(found('description', { description: '<meta name="description" property="description" content="A">' })).toEqual([]);
    expect(found('open-graph', { head: OG })).toEqual([]);
    expect(found('open-graph', {})).toEqual([]);
  });

  it('json-ld: parses, has a context, and names each node of a graph once', () => {
    expect(found('json-ld', { head: ld('{"@context":') })).toEqual(['the JSON-LD block is not valid JSON']);
    expect(found('json-ld', { head: ld('"text"') })).toEqual(['the JSON-LD block is not an object']);
    expect(found('json-ld', { head: ld('{"@context":"https://schema.org"}') + ld('[{"@type":"Thing"}]') })).toEqual(['JSON-LD block 2 has no @context']);
    const graph = (...ids: string[]): string => ld(JSON.stringify({ '@context': 'https://schema.org', '@graph': ids.map((id) => ({ '@id': id })) }));
    expect(found('json-ld', { head: graph('#a', '#b', '#a', '#a') })).toEqual(['the JSON-LD block has more than one node with the @id "#a"']);
    expect(found('json-ld', { head: graph('#a', '#b') })).toEqual([]);
    expect(found('json-ld', { head: '<script>not json</script>' })).toEqual([]);
  });

  it('links: the check of checkLinks, on the page that holds the link', () => {
    const files = [doc({ body: '<h1>A</h1><a href="/gone">x</a><a href="/b#no">y</a><a href="/users/7">z</a>' }), doc({}, '/b')];
    expect(auditSeo(files, { routes: ['/users/:id'] })).toEqual([
      { path: '/', rule: 'links', severity: 'error', message: '/b#no has no target (no id "no" on /b)' },
      { path: '/', rule: 'links', severity: 'error', message: '/gone has no target (no such page)' },
    ]);
  });

  it('placeholder: draft text in the head or in the page, not in a code sample', () => {
    expect(found('placeholder', { title: '<title>TODO</title>', description: '<meta name="description" content="undefined">' })).toEqual([
      '<title> is placeholder text: "TODO"',
      'description is placeholder text: "undefined"',
    ]);
    expect(found('placeholder', { body: '<h1>A</h1><p>Lorem</p><p> ipsum</p>' })).toEqual([]);
    expect(found('placeholder', { body: '<h1>A</h1><p><b>Lorem</b>\n ipsum dolor</p>' })).toEqual(['the text of the page has a placeholder: "Lorem ipsum"']);
    expect(found('placeholder', { body: '<h1>A</h1><p>Text</p> <p>Lorem ipsum...</p>and more' })).toHaveLength(1);
    expect(found('placeholder', { body: '<h1>A</h1><p>Text, then lorem ipsum, dolor</p>' })).toHaveLength(1);
    expect(found('placeholder', { title: '<title>The history of Lorem Ipsum</title>', body: '<h1>A</h1><p>Lorem Ipsum is the dummy text of printers.</p>' })).toEqual([]);
    expect(found('placeholder', { body: '<h1>[object Object]</h1>' })).toHaveLength(1);
    expect(found('placeholder', { title: '<title>TODO lists</title>', body: '<h1>A</h1><pre>lorem ipsum</pre><p><code>[object Object]</code></p>' })).toEqual([]);
  });
});

/** One planted defect per rule, with every rule that notices it: a rule that stops noticing fails here, and so does one that starts to. */
const PLANTED: ReadonlyArray<readonly [defect: string, parts: Parts, by: readonly SeoRule[]]> = [
  ['none', {}, []],
  ['no title', { title: '' }, ['title']],
  ['no description', { description: '' }, ['description']],
  ['no language', { html: '<html>' }, ['lang']],
  ['no h1', { body: '<p>Page</p>' }, ['h1']],
  ['h1 to h3', { body: '<h1>A</h1><h3>B</h3>' }, ['heading-order']],
  ['image without alt', { body: '<h1>A</h1><img src="/a.png">' }, ['img-alt']],
  ['two canonicals', { head: '<link rel="canonical" href="/a"><link rel="canonical" href="/b">' }, ['canonical', 'links']],
  ['Open Graph without an image', { head: og('title', 'A') + og('description', 'B') }, ['open-graph']],
  ['broken JSON-LD', { head: ld('{') }, ['json-ld']],
  ['link to nowhere', { body: '<h1>A</h1><a href="/gone">x</a>' }, ['links']],
  ['dummy text', { body: '<h1>A</h1><p>Lorem ipsum</p>' }, ['placeholder']],
  // Known misses: the audit reads markup, not meaning.
  ['alt that says nothing', { body: '<h1>A</h1><img src="/a.png" alt="image">' }, []],
  ['two pages with one title', { title: '<title>Same</title>' }, []],
];

describe('planted defects x rules', () => {
  it.each(PLANTED)('%s', (defect, parts, by) => {
    const files = [doc(parts), doc(defect === 'two pages with one title' ? parts : {}, '/other')];
    expect([...new Set(auditSeo(files).map((finding) => finding.rule))]).toEqual(by);
  });
});

describe('auditSeo', () => {
  it('asks a page out of the index for no search or share tags', () => {
    const bare: Parts = { description: '', head: '<link rel="canonical" href="x">' + og('title', 'A') };
    const rules = (files: StaticFile[]): string[] => auditSeo(files).map((finding) => finding.rule);
    expect(rules([doc(bare)])).toEqual(['description', 'canonical', 'open-graph', 'open-graph']);
    expect(rules([doc({ ...bare, head: bare.head + '<meta name="robots" content="follow, NOINDEX">' })])).toEqual([]);
    for (const value of ['max-image-preview:none', 'max-image-preview: none', 'index, max-image-preview : none, follow']) {
      expect(rules([doc({ ...bare, head: bare.head + `<meta name="robots" content="${value}">` })])).toHaveLength(4);
    }
    expect(rules([doc({ ...bare, head: bare.head + '<meta name="robots" content="max-image-preview: none, none">' })])).toEqual([]);
    expect(rules([{ ...doc(bare), path: '/404.html', file: '404.html' }])).toEqual([]);
  });

  it('sorts by page and rule, and says a repeated problem once', () => {
    const files = [doc({ title: '', body: '<img src="/a.png"><img src="/a.png">' }, '/b'), doc({ html: '<html>' }, '/a')];
    expect(auditSeo(files).map(({ path, rule }) => `${path} ${rule}`)).toEqual(['/a lang', '/b title', '/b h1', '/b img-alt']);
  });

  it('changes severities, turns rules off and leaves pages out', () => {
    const files = [doc({ title: '', html: '<html>' }), doc({ title: '' }, '/draft')];
    const options: SeoAuditOptions = { rules: { title: 'warning', lang: 'off' }, exclude: (path) => path === '/draft' };
    expect(auditSeo(files, options)).toEqual([{ path: '/', rule: 'title', severity: 'warning', message: 'the page has no <title>' }]);
    expect(auditSeo([doc({ body: '<h1>A</h1><a href="/gone">x</a>' })], { rules: { links: 'off' } })).toEqual([]);
  });

  it('refuses an unknown rule, severity or exclude', () => {
    expect(() => auditSeo([], { rules: { titel: 'off' } as never })).toThrow('pages: auditSeo: there is no rule "titel"; the rules are title, description');
    expect(() => auditSeo([], { rules: { title: 'fatal' } as never })).toThrow('rule "title" must be "error", "warning" or "off"');
    expect(() => auditSeo([], { exclude: ['/a'] as never })).toThrow('`exclude` must be a function');
  });

  it.each(['<svg><defs><style/></defs></svg>', '<svg><title/></svg>', '<svg><script/></svg>', '<svg><style/><g>', "<svg><![CDATA[it's]]></svg>", "<p title=it's>", '</p ">', "<?xml it's ?>"])(
    'sees the rest of the page after %s',
    (before) => {
      expect(auditSeo([doc({ body: `${before}<h1>Page</h1>` })])).toEqual([]);
      expect(found('links', { body: `${before}<h1>Page</h1><a href="/gone">x</a>` })).toEqual(['/gone has no target (no such page)']);
    },
  );

  it('keeps linear time on many equal tags, broken links and repeated ids', () => {
    const many = 100_000;
    const links = Array.from({ length: many }, (_, index) => `<a href="/gone${index}">x</a>`).join('');
    const nodes = Array.from({ length: 4 * many }, (_, index) => ({ '@id': `#${index % (2 * many)}` }));
    const started = process.cpuUsage();
    const findings = auditSeo([doc({ head: OG.repeat(many / 2) + ld(JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes })), body: `<h1>A</h1>${links}` })]);
    const { user, system } = process.cpuUsage(started);
    expect(findings.filter((finding) => finding.rule === 'links')).toHaveLength(many);
    expect(findings.filter((finding) => finding.rule === 'json-ld')).toHaveLength(2 * many);
    expect((user + system) / 1000).toBeLessThan(10_000);
  });

  it('reads only HTML files', () => {
    expect(auditSeo([{ path: '/llms.txt', file: 'llms.txt', body: '<h1>', contentType: 'text/plain' }])).toEqual([]);
  });

  it('keeps its place after characters whose lowercase is longer, and ends on markup that is cut short', () => {
    expect(auditSeo([doc({ title: `<title>${'İ'.repeat(40)}</title>` })])).toEqual([]);
    for (const tail of ['<', '<!--', '<a href="', '<title>x', '</', '1 < 2', '<?x']) {
      const file = { ...doc(), body: `<html lang="en"><h1>A</h1>${tail}` };
      expect(auditSeo([file]).map((finding) => finding.rule)).toContain('description');
    }
  });
});

describe('tupikPages({ seo })', () => {
  let built: BuiltSite | undefined;
  afterEach(async () => {
    await built?.remove();
    built = undefined;
    clearPrerender();
  });

  const site = (body: string, head: PageHead = { description: 'About' }) => (): FixtureApp => {
    const page = definePage({ access: 'public', prerender: true, head, title: 'Page', component: () => h('main', { dangerouslySetInnerHTML: { __html: body } }) });
    const module = createPages({ pages: { '/pages/index.tsx': page } });
    return createApp({ authenticate: () => null }).register(module).notFound(module.notFound);
  };
  const seoLogs = (logs: readonly string[]): string[] => logs.filter((line) => line.includes('seo:'));
  const written = (out: string): Promise<boolean> =>
    access(join(out, 'client', 'index.html')).then(
      () => true,
      () => false,
    );
  const failing = async (seo: TupikPagesOptions['seo'] & object, body: string): Promise<string> => {
    const failure: unknown = await buildSite({ seo }, { app: site(body) }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    built = { ...failedOut(failure), logs: [] };
    return (failure as Error).message;
  };

  it('does nothing by default', async () => {
    built = await buildSite({}, { app: site('<h2>x</h2>') });
    expect(seoLogs(built.logs)).toEqual([]);
  });

  it('prints the findings and writes the site when it only reports', async () => {
    built = await buildSite({ seo: true }, { app: site('<h2>A</h2><h4>B</h4>') });
    expect(seoLogs(built.logs)).toEqual([
      'tupik-pages: seo: 1 error, 1 warning\n  / error h1: the page has no <h1>\n  / warning heading-order: <h4> "B" comes after <h2>; a level is skipped',
    ]);
    expect(await readFile(join(built.out, 'client', 'index.html'), 'utf8')).toContain('<h2>A</h2>');
  });

  it('says so when a page rendered by the package has no findings', async () => {
    built = await buildSite({ seo: { failOn: 'warning' } }, { app: site('<h1>A</h1>') });
    expect(seoLogs(built.logs)).toEqual(['tupik-pages: seo: no findings']);
  });

  it('fails on an error before any page is written', async () => {
    expect(await failing({ failOn: 'error' }, '<h2>A</h2>')).toBe('tupik-pages: seo: 1 error, 0 warnings\n  / error h1: the page has no <h1>');
    expect(await written(built?.out ?? '')).toBe(false);
  });

  it('fails on a warning only when asked to', async () => {
    const body = '<h1>A</h1><h3>B</h3>';
    built = await buildSite({ seo: { failOn: 'error' } }, { app: site(body) });
    expect(await written(built.out)).toBe(true);
    await built.remove();
    expect(await failing({ failOn: 'warning' }, body)).toContain('seo: 0 errors, 1 warning');
  });

  it('passes rules, exclude and the base of the site on', async () => {
    built = await buildSite({ seo: { failOn: 'warning', rules: { h1: 'off' } } }, { app: site('<a href="/docs/">x</a>'), base: '/docs/' });
    expect(seoLogs(built.logs)).toEqual(['tupik-pages: seo: no findings']);
    await built.remove();
    built = await buildSite({ seo: { failOn: 'warning', exclude: () => true } }, { app: site('') });
    expect(await written(built.out)).toBe(true);
  });

  it('refuses wrong options when the config loads', () => {
    expect(() => tupikPages({ seo: 'yes' as never })).toThrow('tupik-pages: `seo` must be true, false or an object');
    expect(() => tupikPages({ seo: { failOn: 'never' as never } })).toThrow('`seo.failOn` must be "error" or "warning"');
    expect(() => tupikPages({ seo: { rules: { nope: 'off' } as never } })).toThrow('tupik-pages: `seo`: there is no rule "nope"');
    expect(() => tupikPages({ seo: false })).not.toThrow();
  });
});
