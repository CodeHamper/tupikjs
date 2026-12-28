import { afterEach, describe, expect, it } from 'vitest';
import { AI_CRAWLERS, createPages, robotsFile } from '../index.js';
import type { RobotsOptions, RobotsRule } from '../index.js';
import { clearPrerender, collectBuildFiles } from '../prerender-registry.js';

const ORIGIN = 'https://x.dev';
const rules = (...list: RobotsRule[]): RobotsOptions => ({ rules: list });

describe('robotsFile', () => {
  it('allows every crawler and points at the sitemap by default', () => {
    expect(robotsFile(ORIGIN)).toEqual({
      path: '/robots.txt',
      file: 'robots.txt',
      body: 'User-agent: *\nAllow: /\n\nSitemap: https://x.dev/sitemap.xml\n',
      contentType: 'text/plain; charset=utf-8',
    });
  });

  it('writes no Sitemap line without an origin or with `sitemap: false`', () => {
    expect(robotsFile().body).toBe('User-agent: *\nAllow: /\n');
    expect(robotsFile(ORIGIN, { sitemap: false }).body).toBe('User-agent: *\nAllow: /\n');
  });

  it('writes one group per rule, in order, with every crawler and path of each', () => {
    const file = robotsFile(ORIGIN, rules({ userAgent: '*', allow: '/admin/help', disallow: ['/admin/', '/*.pdf$'] }, { userAgent: ['BotA', 'BotB'], disallow: '/' }));
    expect(file.body).toBe(
      [
        'User-agent: *',
        'Allow: /admin/help',
        'Disallow: /admin/',
        'Disallow: /*.pdf$',
        '',
        'User-agent: BotA',
        'User-agent: BotB',
        'Disallow: /',
        '',
        'Sitemap: https://x.dev/sitemap.xml',
        '',
      ].join('\n'),
    );
  });

  it('checks the origin as the sitemap does, and normalizes it', () => {
    expect(robotsFile('https://X.dev:443').body).toContain('Sitemap: https://x.dev/sitemap.xml');
    for (const origin of ['http://x.dev', 'https://x.dev/', 'https://x.dev/docs', 'x.dev', 'https://x.dev\nDisallow: /']) {
      expect(() => robotsFile(origin)).toThrow('pages: robots origin must be an https:// origin without a path');
    }
  });

  it('refuses a Sitemap line without an origin', () => {
    expect(() => robotsFile(undefined, { sitemap: true })).toThrow('pages: robots `sitemap` needs an origin');
  });

  it('refuses a crawler token that could write another line, or none at all', () => {
    for (const userAgent of ['', 'Bot A', 'Bot\nDisallow: /', 'Bot#', 'Bo*']) {
      expect(() => robotsFile(ORIGIN, rules({ userAgent, allow: '/' }))).toThrow('pages: robots userAgent');
    }
    expect(() => robotsFile(ORIGIN, rules({ userAgent: [], allow: '/' }))).toThrow('pages: every robots rule needs a `userAgent`');
  });

  it('refuses a path that is not one', () => {
    for (const path of ['', 'admin', 'https://x.dev/a', '/a b', '/a#b', '/a\nAllow: /', '/a\0b', '/a\x7f', '/a\x85']) {
      expect(() => robotsFile(ORIGIN, rules({ userAgent: '*', disallow: path }))).toThrow('pages: robots disallow');
      expect(() => robotsFile(ORIGIN, rules({ userAgent: '*', allow: [path] }))).toThrow('pages: robots allow');
    }
  });

  it('refuses a rule without paths and a crawler listed twice, in any case', () => {
    expect(() => robotsFile(ORIGIN, rules({ userAgent: 'BotA' }))).toThrow('pages: the robots rule of "BotA" needs `allow` or `disallow`');
    for (const [first, second] of [['BotA', 'bota'], ['bota', 'BotA'], ['BotA', 'BotA']] as const) {
      expect(() => robotsFile(ORIGIN, rules({ userAgent: first, allow: '/' }, { userAgent: second, disallow: '/' }))).toThrow(`pages: robots userAgent "${second}" is listed twice`);
    }
  });

  it('names the rule that is not an object, and refuses rules that are not a list', () => {
    const untyped = (value: unknown) => () => robotsFile(undefined, { rules: value as RobotsRule[] });
    const valid = { userAgent: '*', allow: '/' };
    for (const item of [null, undefined, 'Googlebot', 7, true, [valid]]) {
      expect(untyped([item])).toThrow(new TypeError('pages: robots `rules[0]` must be an object with `userAgent` and `allow` or `disallow`'));
      expect(untyped([valid, item])).toThrow('pages: robots `rules[1]` must be an object');
    }
    for (const value of [null, valid, 'Googlebot', 7, new Set([valid])]) {
      expect(untyped(value)).toThrow(new TypeError("pages: robots `rules` must be an array, such as [{ userAgent: '*', allow: '/' }]"));
      // `createPages` refuses it at startup too, instead of writing a file that allows every crawler.
      expect(() => createPages({ pages: {}, robots: { rules: value as unknown as RobotsRule[] } })).toThrow('pages: robots `rules` must be an array');
    }
    // Only a missing value is the default.
    expect(untyped(undefined)().body).toBe('User-agent: *\nAllow: /\n');
  });

  it('names a field of the wrong type', () => {
    const untyped = (rule: unknown) => () => robotsFile(undefined, { rules: [rule as RobotsRule] });
    expect(untyped({})).toThrow('pages: every robots rule needs a `userAgent`');
    for (const value of [null, 7, {}]) {
      expect(untyped({ userAgent: value, allow: '/' })).toThrow(`pages: robots userAgent ${JSON.stringify(value)} must be`);
      expect(untyped({ userAgent: '*', allow: value })).toThrow(`pages: robots allow ${JSON.stringify(value)} must be`);
      expect(untyped({ userAgent: '*', disallow: value })).toThrow(`pages: robots disallow ${JSON.stringify(value)} must be`);
      for (const rule of [{ userAgent: value, allow: '/' }, { userAgent: '*', allow: value }]) expect(untyped(rule)).toThrow(TypeError);
    }
    expect(untyped({ userAgent: 7n, allow: '/' })).toThrow(new TypeError('pages: robots userAgent 7n must be "*" or a crawler token such as "Googlebot"'));
    // A string that is not valid keeps the plain Error.
    expect(untyped({ userAgent: 'two words', allow: '/' })).not.toThrow(TypeError);
  });

  it('names the field of a value JSON cannot write, at any depth', () => {
    const untyped = (...list: unknown[]) => () => robotsFile(undefined, { rules: list as RobotsRule[] });
    const path = 'must be a path that starts with "/", without spaces, control characters or "#"';
    const token = 'must be "*" or a crawler token such as "Googlebot"';
    const valid = { userAgent: 'BotA', allow: '/' };
    // The type of a value is told before the crawler that is missing from the rule.
    expect(untyped({ allow: { a: 7n } })).toThrow(new TypeError(`pages: robots allow {"a":"7n"} ${path} (in \`rules[0].allow\`)`));
    expect(untyped(valid, { userAgent: '*', disallow: ['/a', { a: [{ b: 7n }] }] })).toThrow(
      new TypeError(`pages: robots disallow {"a":[{"b":"7n"}]} ${path} (in \`rules[1].disallow[1]\`)`),
    );
    expect(untyped({ userAgent: { a: 7n }, allow: '/' })).toThrow(new TypeError(`pages: robots userAgent {"a":"7n"} ${token} (in \`rules[0].userAgent\`)`));
    expect(untyped({ userAgent: '*', allow: ['/a', 7n] })).toThrow(new TypeError(`pages: robots allow 7n ${path}`));
    // A Symbol was `undefined` in the message, or missing from the object.
    expect(untyped({ userAgent: '*', allow: Symbol('x') })).toThrow(new TypeError(`pages: robots allow Symbol(x) ${path}`));
    expect(untyped({ userAgent: '*', allow: { a: Symbol('x') } })).toThrow('pages: robots allow {"a":"Symbol(x)"} must be');
    expect(untyped({ userAgent: '*', allow: () => '/' })).toThrow(new TypeError(`pages: robots allow function ${path}`));
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    expect(untyped({ userAgent: '*', allow: circular })).toThrow(new TypeError(`pages: robots allow [object Object] ${path} (in \`rules[0].allow\`)`));
  });

  it('takes strings and lists of them, with the query of a path as it is', () => {
    const file = robotsFile(undefined, rules({ userAgent: ['BotA', 'BotB'], allow: '/search?lang=pt&page=1', disallow: ['/search?', '/*?sort=*'] }));
    expect(file.body).toBe('User-agent: BotA\nUser-agent: BotB\nAllow: /search?lang=pt&page=1\nDisallow: /search?\nDisallow: /*?sort=*\n');
    // Parameters are written in the path: an object of them has never been a value of a rule.
    expect(() => robotsFile(undefined, { rules: [{ userAgent: '*', allow: { lang: 'pt' } } as unknown as RobotsRule] })).toThrow('pages: robots allow {"lang":"pt"} must be a path');
  });

  it('takes the lists of AI crawlers in a rule, and names none of them on its own', () => {
    const all = [...AI_CRAWLERS.training, ...AI_CRAWLERS.search];
    expect(new Set(all).size).toBe(all.length);
    const body = String(robotsFile(ORIGIN, rules({ userAgent: AI_CRAWLERS.training, disallow: '/' }, { userAgent: AI_CRAWLERS.search, allow: '/' })).body);
    for (const agent of all) {
      expect(body).toContain(`User-agent: ${agent}\n`);
      expect(robotsFile(ORIGIN).body).not.toContain(agent);
    }
  });
});

describe('createPages({ robots })', () => {
  afterEach(() => clearPrerender());
  const built = () => collectBuildFiles([]).find((file) => file.file === 'robots.txt')?.body;

  it('writes no file without the option', () => {
    createPages({ pages: {}, sitemap: { origin: ORIGIN } });
    expect(built()).toBeUndefined();
  });

  it('takes the origin of the sitemap, or its own', () => {
    createPages({ pages: {}, sitemap: { origin: ORIGIN }, robots: {} });
    expect(built()).toBe('User-agent: *\nAllow: /\n\nSitemap: https://x.dev/sitemap.xml\n');
    clearPrerender();
    createPages({ pages: {}, sitemap: { origin: ORIGIN }, robots: { origin: 'https://y.dev' } });
    expect(built()).toContain('Sitemap: https://y.dev/sitemap.xml');
  });

  it('works without any origin, and then has no Sitemap line', () => {
    createPages({ pages: {}, robots: { rules: [{ userAgent: '*', disallow: '/' }] } });
    expect(built()).toBe('User-agent: *\nDisallow: /\n');
  });

  it('refuses an invalid rule at startup', () => {
    expect(() => createPages({ pages: {}, robots: { rules: [{ userAgent: '*', disallow: 'admin' }] } })).toThrow('pages: robots disallow "admin"');
  });
});
