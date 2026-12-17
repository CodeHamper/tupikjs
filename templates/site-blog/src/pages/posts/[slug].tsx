import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { AuthorCard } from '../../components/AuthorCard.js';
import { Layout } from '../../components/Layout.js';
import { PostCard } from '../../components/PostCard.js';
import { PostHeader } from '../../components/PostHeader.js';
import { PrevNext } from '../../components/PrevNext.js';
import { ShareLinks } from '../../components/ShareLinks.js';
import { TableOfContents } from '../../components/TableOfContents.js';
import { SITE } from '../../config.js';
import ReadingProgress from '../../islands/ReadingProgress.js';
import { PostDetailSchema, findPostDetail, listPosts } from '../../lib/posts.js';
import { stringParam } from '../../params.js';

// `authorEmail` is pii (rendered, but auditable); `authorNote` is secret: cut before the component sees it.
const PostProps = classify(PostDetailSchema, { authorEmail: 'pii', authorNote: 'secret' });

export default definePage({
  access: 'public',
  props: PostProps,
  load: (ctx) => findPostDetail(stringParam(ctx, 'slug') ?? '') ?? notFound(),
  prerender: () => listPosts().map((post) => ({ slug: post.slug })),
  title: (post) => post.title,
  head: (post) => ({
    description: post.description,
    canonical: SITE.origin + '/posts/' + post.slug,
    meta: [{ property: 'og:image', content: SITE.origin + post.cover }],
  }),
  component: (post) => (
    <Layout current="/">
      <ReadingProgress />
      <header class="section-sm bl-post-head">
        <div class="container stack stack-lg">
          <PostHeader
            title={post.title}
            description={post.description}
            tags={post.tags}
            date={post.date}
            readingMinutes={post.readingMinutes}
            authorName={post.authorName}
          />
        </div>
      </header>
      <div class="container grid grid-cols-1 gap-12 lg:grid-cols-3 lg:gap-16">
        <div class="stack stack-lg min-w-0 lg:col-span-2">
          <div id="article" class="prose prose-lg w-full bl-article" dangerouslySetInnerHTML={{ __html: post.html }} />
          <ShareLinks url={SITE.origin + '/posts/' + post.slug} title={post.title} />
          <AuthorCard name={post.authorName} role={post.authorRole} bio={post.authorBio} email={post.authorEmail} />
          <PrevNext previous={post.previous} next={post.next} />
        </div>
        <aside class="stack lg:self-start sticky-top">
          <TableOfContents items={post.toc} />
        </aside>
      </div>
      {post.related.length === 0 ? null : (
        <section class="section">
          <div class="container stack stack-lg">
            <h2 class="headline">Related posts</h2>
            <div class="bl-grid grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {post.related.map((item) => (
                <PostCard key={item.slug} post={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </Layout>
  ),
});
