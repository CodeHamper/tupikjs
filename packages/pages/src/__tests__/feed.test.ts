import { describe, expect, it } from 'vitest';
import { RSS_CONTENT_TYPE, rssFeed } from '../feed.js';

const channel = { title: 'Blog', link: 'https://example.com/', description: 'Notes' };

describe('rssFeed', () => {
  it('writes an RSS 2.0 channel with one item per entry, in the order given', () => {
    const xml = rssFeed({
      ...channel,
      items: [
        { title: 'Second', link: 'https://example.com/posts/second', description: 'Two', date: '2026-02-01' },
        { title: 'First', link: 'https://example.com/posts/first', description: 'One', date: '2026-01-01' },
      ],
    });

    expect(xml).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0">',
        '  <channel>',
        '    <title>Blog</title>',
        '    <link>https://example.com/</link>',
        '    <description>Notes</description>',
        '    <item>',
        '      <title>Second</title>',
        '      <link>https://example.com/posts/second</link>',
        '      <guid isPermaLink="true">https://example.com/posts/second</guid>',
        '      <pubDate>Sun, 01 Feb 2026 00:00:00 GMT</pubDate>',
        '      <description>Two</description>',
        '    </item>',
        '    <item>',
        '      <title>First</title>',
        '      <link>https://example.com/posts/first</link>',
        '      <guid isPermaLink="true">https://example.com/posts/first</guid>',
        '      <pubDate>Thu, 01 Jan 2026 00:00:00 GMT</pubDate>',
        '      <description>One</description>',
        '    </item>',
        '  </channel>',
        '</rss>',
        '',
      ].join('\n'),
    );
  });

  it('escapes every text and URL for XML', () => {
    const xml = rssFeed({
      title: `A & B <c> "d" 'e'`,
      link: 'https://example.com/?a=1&b=2',
      description: ']]> </description><x>',
      items: [{ title: '<script>x</script>', link: 'https://example.com/p?a=1&b=<2>', description: 'R&D "quoted"' }],
    });

    expect(xml).toContain('<title>A &amp; B &lt;c&gt; &quot;d&quot; &apos;e&apos;</title>');
    expect(xml).toContain('<link>https://example.com/?a=1&amp;b=2</link>');
    expect(xml).toContain('<description>]]&gt; &lt;/description&gt;&lt;x&gt;</description>');
    expect(xml).toContain('<title>&lt;script&gt;x&lt;/script&gt;</title>');
    expect(xml).toContain('<link>https://example.com/p?a=1&amp;b=&lt;2&gt;</link>');
    expect(xml).toContain('<guid isPermaLink="true">https://example.com/p?a=1&amp;b=&lt;2&gt;</guid>');
    expect(xml).toContain('<description>R&amp;D &quot;quoted&quot;</description>');
    expect(xml).not.toContain('<script>');
  });

  it('drops the control characters XML 1.0 forbids', () => {
    expect(rssFeed({ ...channel, title: `a${String.fromCharCode(0)}b${String.fromCharCode(11)}c\td`, items: [] })).toContain('<title>abc\td</title>');
  });

  it('reads a calendar date as midnight UTC, and takes a full ISO date or a Date', () => {
    const dateOf = (date: string | Date): string | undefined =>
      /<pubDate>(.*)<\/pubDate>/.exec(rssFeed({ ...channel, items: [{ title: 'x', link: 'https://example.com/x', date }] }))?.[1];

    expect(dateOf('2026-12-13')).toBe('Sun, 13 Dec 2026 00:00:00 GMT');
    expect(dateOf('2026-12-13T22:30:00-03:00')).toBe('Mon, 14 Dec 2026 01:30:00 GMT');
    expect(dateOf('2026-12-13T10:00:00Z')).toBe('Sun, 13 Dec 2026 10:00:00 GMT');
    expect(dateOf(new Date(Date.UTC(2026, 0, 2, 3, 4, 5)))).toBe('Fri, 02 Jan 2026 03:04:05 GMT');
  });

  it('leaves out pubDate and description when the item has none, and takes its own guid', () => {
    const xml = rssFeed({ ...channel, items: [{ title: 'x', link: 'https://example.com/x', guid: 'tag:example.com,2026:x' }] });

    expect(xml).not.toContain('<pubDate>');
    expect(xml.match(/<description>/g)).toHaveLength(1);
    expect(xml).toContain('<guid isPermaLink="false">tag:example.com,2026:x</guid>');
  });

  it('writes the channel language when given', () => {
    expect(rssFeed({ ...channel, language: 'pt-BR', items: [] })).toContain('    <description>Notes</description>\n    <language>pt-BR</language>\n  </channel>');
    expect(rssFeed({ ...channel, items: [] })).not.toContain('<language>');
  });

  it('rejects a date it cannot read, naming the item', () => {
    const feed = (date: unknown): string => rssFeed({ ...channel, items: [{ title: 'Bad post', link: 'https://example.com/x', date: date as string }] });

    expect(() => feed('next week')).toThrow('feed: item "Bad post" has an invalid date "next week"; use "2026-01-31", an ISO 8601 date and time, or a Date');
    expect(() => feed('2026-13-45')).toThrow('feed: item "Bad post" has an invalid date');
    expect(() => feed(new Date(Number.NaN))).toThrow('feed: item "Bad post" has an invalid date');
    expect(() => feed(20260101)).toThrow('feed: item "Bad post" has an invalid date');
  });

  it('rejects a link that is not an absolute http(s) URL, since a feed is read outside the site', () => {
    expect(() => rssFeed({ ...channel, link: '/blog', items: [] })).toThrow('feed: the channel link must be an absolute http(s) URL, got "/blog"');
    expect(() => rssFeed({ ...channel, items: [{ title: 'Post', link: '/posts/a' }] })).toThrow('feed: the link of item "Post" must be an absolute http(s) URL, got "/posts/a"');
    expect(() => rssFeed({ ...channel, items: [{ title: 'Post', link: 'javascript:alert(1)' }] })).toThrow('must be an absolute http(s) URL');
  });

  it('exports the content type of the response', () => {
    expect(RSS_CONTENT_TYPE).toBe('application/rss+xml; charset=utf-8');
  });
});
