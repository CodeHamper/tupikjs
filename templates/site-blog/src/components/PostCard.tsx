import type { Post } from '../data/posts.js';

export function PostCard({ post }: { readonly post: Post }) {
  return (
    <article class="card card-interactive">
      <div class="card-body stack">
        <p class="text-sm text-muted">
          <time dateTime={post.date}>{post.date}</time> · {post.authorName}
        </p>
        <h2 class="title">
          <a href={'/posts/' + post.slug}>{post.title}</a>
        </h2>
        <p class="text-muted">{post.excerpt}</p>
      </div>
    </article>
  );
}
