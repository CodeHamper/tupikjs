import type { Metadata } from 'next';
import { getPage, getPosts } from '../lib/content';

const home = getPage('home');

export const metadata: Metadata = { title: home.data.title, description: home.data.excerpt };

export default function HomePage() {
  return (
    <>
      <h1>{home.data.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: home.html }} />
      <ul className="post-list">
        {getPosts().map((post) => (
          <li key={post.slug}>
            <a href={`/posts/${post.slug}`}>{post.data.title}</a> <time dateTime={post.data.date}>{post.data.date}</time>
            <p>{post.data.excerpt}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
