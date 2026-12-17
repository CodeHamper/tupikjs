import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { SITE } from '../config.js';
import { AUTHORS } from '../data/authors.js';

// A static page: it renders only name, role and bio, never the email or the internal note of an author.
export default definePage({
  access: 'public',
  prerender: true,
  head: { description: 'Who writes these notes and why.', canonical: SITE.origin + '/about' },
  component: () => (
    <Layout current="/about">
      <section class="section-sm bl-masthead">
        <div class="container container-narrow stack stack-lg">
          <div class="stack stack-sm bl-masthead-head">
            <span class="eyebrow">About</span>
            <h1 class="display">The people behind the notes</h1>
            <p class="lead">A small team that writes about the parts of the web most readers never see: how pages load, what they store and how they read.</p>
          </div>
          <div class="prose">
            <p>Every post is written for one reader who has a deadline and a slow connection. We keep the pages light, measure them before we publish and say so when a number is an estimate.</p>
          </div>
          <div class="bl-people grid grid-cols-1 gap-6 md:grid-cols-2">
            {Object.values(AUTHORS).map((author) => (
              <section key={author.name} class="card card-compact">
                <div class="card-body stack stack-sm">
                  <div class="person">
                    <span class="avatar">{author.name.slice(0, 1)}</span>
                    <span>
                      <span class="person-name block">{author.name}</span>
                      <span class="person-meta block">{author.role}</span>
                    </span>
                  </div>
                  <p class="text-sm">{author.bio}</p>
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  ),
});
