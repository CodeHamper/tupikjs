import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PostCard } from '../components/PostCard.js';
import { POSTS } from '../data/posts.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/">
      <section class="section">
        <div class="container container-narrow stack stack-lg">
          <div class="stack stack-sm">
            <span class="eyebrow">Blog</span>
            <h1 class="display">Latest posts</h1>
          </div>
          {POSTS.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      </section>
    </Layout>
  ),
});
