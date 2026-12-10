import { definePage } from '@tupik/pages';
import { FeaturedPost } from '../components/FeaturedPost.js';
import { Layout } from '../components/Layout.js';
import { PostCard } from '../components/PostCard.js';
import { TagBadges } from '../components/TagBadges.js';
import { allTags, listPosts } from '../lib/posts.js';

export default definePage({
  access: 'public',
  prerender: true,
  component: () => {
    const [latest, ...older] = listPosts();
    return (
      <Layout current="/">
        <section class="section-sm">
          <div class="container stack stack-lg">
            <div class="stack stack-sm max-w-3xl">
              <span class="eyebrow">Blog</span>
              <h1 class="display">Notes on building for the web</h1>
              <p class="lead">Short essays on speed, privacy and writing, from the two people who ship this site.</p>
            </div>
            {latest === undefined ? null : <FeaturedPost post={latest} />}
          </div>
        </section>
        <section class="section">
          <div class="container stack stack-lg">
            <div class="cluster cluster-between">
              <h2 class="headline">More posts</h2>
              <TagBadges tags={allTags()} />
            </div>
            <div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {older.map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
            </div>
          </div>
        </section>
      </Layout>
    );
  },
});
