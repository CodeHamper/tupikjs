import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { posts, sortedPosts } from '../../content.js';

const PostProps = s.object({ title: s.string(), date: s.string(), excerpt: s.string(), html: s.string() });

export default definePage({
  access: 'public',
  props: PostProps,
  load: (ctx) => {
    const post = posts.get(String(ctx.params['slug'] ?? ''));
    return post === undefined ? notFound() : { ...post.data, html: post.html };
  },
  prerender: () => sortedPosts.map((post) => ({ slug: post.slug })),
  title: (post) => post.title,
  head: (post) => ({ description: post.excerpt }),
  component: (post) => (
    <article>
      <h1>{post.title}</h1>
      <p class="post-meta">
        <time datetime={post.date}>{post.date}</time>
      </p>
      <div dangerouslySetInnerHTML={{ __html: post.html }} />
    </article>
  ),
});
