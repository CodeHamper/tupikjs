import type { PostSummary } from './posts.js';

interface FeedSite {
  readonly name: string;
  readonly tagline: string;
  readonly origin: string;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** RSS 2.0 feed of the posts, newest first. */
export function feedXml(list: readonly PostSummary[], site: FeedSite): string {
  const items = list.map((post) => {
    const link = `${site.origin}/posts/${post.slug}`;
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${site.origin}/</link>
    <description>${escapeXml(site.tagline)}</description>
${items.join('\n')}
  </channel>
</rss>
`;
}

/** llms.txt: the site summary and a link per post, for language models that read the site. */
export function llmsTxt(list: readonly PostSummary[], site: FeedSite): string {
  const lines = list.map((post) => `- [${post.title}](${site.origin}/posts/${post.slug}): ${post.description}`);
  return `# ${site.name}\n\n> ${site.tagline}\n\n## Posts\n\n${lines.join('\n')}\n`;
}
