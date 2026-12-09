import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Layout } from '../../components/Layout.js';
import { PostHeader } from '../../components/PostHeader.js';
import { POSTS } from '../../data/posts.js';
import LikeButton from '../../islands/LikeButton.js';
import { stringParam } from '../../params.js';

// `authorEmail` is pii (rendered, but auditable); `editorNotes` is secret: cut before the component sees it.
const PostProps = classify(
  z.object({
    title: z.string(),
    date: z.string(),
    authorName: z.string(),
    authorEmail: z.string(),
    paragraphs: z.array(z.string()),
    editorNotes: z.string(),
  }),
  { authorEmail: 'pii', editorNotes: 'secret' },
);

export default definePage({
  access: 'public',
  props: PostProps,
  load: (ctx) => {
    const post = POSTS.find((candidate) => candidate.slug === stringParam(ctx, 'slug'));
    if (post === undefined) return new Response('Not found', { status: 404 });
    return post;
  },
  title: (post) => post.title,
  component: (post) => (
    <Layout current="/">
      <article class="section">
        <div class="container container-narrow stack stack-lg">
          <PostHeader title={post.title} date={post.date} authorName={post.authorName} authorEmail={post.authorEmail} />
          <div class="prose prose-lg">
            {post.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <LikeButton initial={0} />
        </div>
      </article>
    </Layout>
  ),
});
