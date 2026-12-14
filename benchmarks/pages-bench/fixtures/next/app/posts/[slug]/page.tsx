import type { Metadata } from 'next';
import { getPost, getPosts } from '../../../lib/content';

interface Props {
  readonly params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  return { title: post.data.title, description: post.data.excerpt };
}

export default async function PostPage({ params }: Props) {
  const post = getPost((await params).slug);
  return (
    <article>
      <h1>{post.data.title}</h1>
      <p className="post-meta">
        <time dateTime={post.data.date}>{post.data.date}</time>
      </p>
      <div dangerouslySetInnerHTML={{ __html: post.html }} />
    </article>
  );
}
