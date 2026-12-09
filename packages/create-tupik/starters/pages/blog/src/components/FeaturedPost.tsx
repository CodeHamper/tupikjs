import { formatDate } from '../lib/posts.js';
import type { PostSummary } from '../lib/posts.js';
import { Cover } from './Cover.js';
import { TagBadges } from './TagBadges.js';

/** The newest post, large: the cover beside the summary on wide screens. */
export function FeaturedPost({ post }: { readonly post: PostSummary }) {
  return (
    <article class="card card-interactive card-spacious">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-center">
        <Cover src={post.cover} alt={post.coverAlt} priority />
        <div class="card-body stack stack-sm min-w-0">
          <span class="eyebrow">Latest</span>
          <TagBadges tags={post.tags.slice(0, 2)} />
          <h2 class="headline">
            <a class="text-fg" href={'/posts/' + post.slug}>{post.title}</a>
          </h2>
          <p class="lead">{post.description}</p>
          <p class="text-sm text-muted">
            <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.authorName} · {post.readingMinutes} min read
          </p>
        </div>
      </div>
    </article>
  );
}
