/** One entry of the feed. */
export interface FeedItem {
  readonly title: string;
  /** Absolute http(s) URL of the entry; also its `<guid>` unless `guid` is set. */
  readonly link: string;
  /** Summary of the entry, as plain text. It is escaped, so HTML in it shows as text in a reader. */
  readonly description?: string | undefined;
  /**
   * When the entry was published: a calendar date (`2026-01-31`, read as midnight UTC, the form frontmatter
   * carries), an ISO 8601 date and time, or a `Date`. Left out, the item has no `<pubDate>`.
   */
  readonly date?: string | Date | undefined;
  /** A stable id that is not the URL; written with `isPermaLink="false"`. Default: `link`. */
  readonly guid?: string | undefined;
}

export interface FeedOptions {
  /** Name of the site or of the feed. */
  readonly title: string;
  /** Absolute http(s) URL of the site the feed belongs to. */
  readonly link: string;
  readonly description: string;
  /** Language of the feed, such as `en` or `pt-BR`. */
  readonly language?: string | undefined;
  /** Entries in the order they should appear: sort newest first before passing them. */
  readonly items: readonly FeedItem[];
}

/** `Content-Type` of the response that carries the feed. */
export const RSS_CONTENT_TYPE = 'application/rss+xml; charset=utf-8';

/** Characters XML 1.0 cannot carry, even escaped. */
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\x00-\x08\x0B\x0C\x0E-\x1F]/g;

function escapeXml(value: string): string {
  return value
    .replace(FORBIDDEN, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ABSOLUTE_URL = /^https?:\/\/[^\s]+$/i;

/** The RFC 822 date RSS asks for, in UTC. */
function pubDate(item: FeedItem): string | undefined {
  const date: unknown = item.date;
  if (date === undefined) return undefined;
  const parsed = date instanceof Date ? date : typeof date === 'string' ? new Date(CALENDAR_DATE.test(date) ? `${date}T00:00:00Z` : date) : undefined;
  // A calendar date the engine rolled over (2026-02-31) is as wrong as one it could not read.
  const rolled = parsed !== undefined && typeof date === 'string' && CALENDAR_DATE.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) !== date;
  if (parsed === undefined || Number.isNaN(parsed.getTime()) || rolled) {
    const shown = typeof date === 'string' ? JSON.stringify(date) : String(date);
    throw new Error(`feed: item "${item.title}" has an invalid date ${shown}; use "2026-01-31", an ISO 8601 date and time, or a Date`);
  }
  return parsed.toUTCString();
}

function absolute(url: string, what: string): string {
  if (typeof url !== 'string' || !ABSOLUTE_URL.test(url)) throw new Error(`feed: ${what} must be an absolute http(s) URL, got ${JSON.stringify(url)}`);
  return escapeXml(url);
}

/**
 * An RSS 2.0 feed as a string: serve it from a route with `RSS_CONTENT_TYPE`, or return it from a prerendered
 * route so the build writes `rss.xml`. Every text and URL is escaped for XML; nothing is read as markup. Items keep
 * the order given. A link that is not an absolute http(s) URL, or a date that cannot be read, throws with the item.
 */
export function rssFeed(options: FeedOptions): string {
  const items = options.items.map((item) => {
    const link = absolute(item.link, `the link of item "${item.title}"`);
    const date = pubDate(item);
    return [
      '    <item>',
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${link}</link>`,
      item.guid === undefined ? `      <guid isPermaLink="true">${link}</guid>` : `      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>`,
      ...(date === undefined ? [] : [`      <pubDate>${date}</pubDate>`]),
      ...(item.description === undefined ? [] : [`      <description>${escapeXml(item.description)}</description>`]),
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(options.title)}</title>`,
    `    <link>${absolute(options.link, 'the channel link')}</link>`,
    `    <description>${escapeXml(options.description)}</description>`,
    ...(options.language === undefined ? [] : [`    <language>${escapeXml(options.language)}</language>`]),
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
