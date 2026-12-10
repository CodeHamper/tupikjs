import { formatDate } from '../lib/posts.js';
import type { PostSummary } from '../lib/posts.js';
import { Cover } from './Cover.js';
import { TagBadges } from './TagBadges.js';

/** A post in a grid: the cover, its first tags, the title, the summary and the reading time. */
export function PostCard({ post }: { readonly post: PostSummary }) {
  return (
    <article class="card card-interactive">
      <Cover src={post.cover} alt={post.coverAlt} priority={false} />
      <div class="card-body stack stack-sm">
        <TagBadges tags={post.tags.slice(0, 2)} />
        <h2 class="title">
          <a class="text-fg" href={'/posts/' + post.slug}>{post.title}</a>
        </h2>
        <p class="text-muted">{post.description}</p>
        <p class="text-sm text-muted">
          <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} min read
        </p>
      </div>
    </article>
  );
}
