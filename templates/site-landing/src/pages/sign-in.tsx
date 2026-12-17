import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { SectionHeader } from '../components/SectionHeader.js';
import { SignInCard } from '../components/SignInCard.js';
import { TestimonialCard } from '../components/TestimonialCard.js';
import { SITE } from '../config.js';
import { TESTIMONIALS } from '../data/testimonials.js';

export default definePage({
  access: 'public',
  prerender: true,
  head: { description: 'Sign in to your account.', canonical: SITE.origin + '/sign-in' },
  component: () => (
    <Layout current="/sign-in">
      <section class="section lp-auth">
        <div class="hero-glow" aria-hidden="true" />
        <div class="container grid gap-12 lg:grid-cols-2 lg:items-center">
          <div class="stack stack-lg">
            <SectionHeader align="start" eyebrow="Sign in" title="Welcome back" lead="Pick up where your team left off." />
            <SignInCard />
          </div>
          <div class="lp-stage">
            <TestimonialCard testimonial={TESTIMONIALS[0]!} />
          </div>
        </div>
      </section>
    </Layout>
  ),
});
