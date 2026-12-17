import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { Layout } from '../../components/Layout.js';
import { PostCard } from '../../components/PostCard.js';
import { SITE } from '../../config.js';
import { allTags, PostSummarySchema, postsWithTag } from '../../lib/posts.js';
import { stringParam } from '../../params.js';

const TagProps = s.object({ tag: s.string(), posts: s.array(PostSummarySchema) });

export default definePage({
  access: 'public',
  props: TagProps,
  load: (ctx) => {
    const tag = stringParam(ctx, 'tag');
    const list = tag === undefined ? [] : postsWithTag(tag);
    if (tag === undefined || list.length === 0) return notFound();
    return { tag, posts: list };
  },
  prerender: () => allTags().map((tag) => ({ tag })),
  title: (page) => `#${page.tag}`,
  head: (page) => ({ description: `Posts tagged ${page.tag}.`, canonical: SITE.origin + '/tags/' + page.tag }),
  component: (page) => (
    <Layout current="/">
      <section class="section-sm bl-masthead">
        <div class="container stack stack-lg">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a href="/">Posts</a>
            <span aria-current="page">#{page.tag}</span>
          </nav>
          <div class="stack stack-sm bl-masthead-head">
            <span class="eyebrow">Tag</span>
            <h1 class="display">{page.tag}</h1>
            <p class="lead">
              {page.posts.length} {page.posts.length === 1 ? 'post' : 'posts'} with this tag.
            </p>
          </div>
        </div>
      </section>
      <section class="section">
        <div class="container bl-grid grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {page.posts.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      </section>
    </Layout>
  ),
});
