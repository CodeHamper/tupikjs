import { definePage } from '@tupik/pages';
import { sitePages, sortedPosts } from '../content.js';

const home = sitePages.get('home');
if (home === undefined) throw new Error('content/pages/home.md is missing');

export default definePage({
  access: 'public',
  prerender: true,
  title: home.data.title,
  head: { description: home.data.excerpt },
  component: () => (
    <>
      <h1>{home.data.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: home.html }} />
      <ul class="post-list">
        {sortedPosts.map((post) => (
          <li key={post.slug}>
            <a href={`/posts/${post.slug}`}>{post.data.title}</a> <time datetime={post.data.date}>{post.data.date}</time>
            <p>{post.data.excerpt}</p>
          </li>
        ))}
      </ul>
    </>
  ),
});
