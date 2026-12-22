import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { Layout } from '../components/Layout.js';
import { SectionHeader } from '../components/SectionHeader.js';
import { SignInCard } from '../components/SignInCard.js';
import { TestimonialCard } from '../components/TestimonialCard.js';
import { SITE } from '../config.js';
import { TESTIMONIALS } from '../data/testimonials.js';
import { SIGN_IN_COOKIE } from '../session.js';

// `password` is secret: a rejected post shows the email again, never the password.
const SignIn = classify(s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }) }), { password: 'secret' });

export default definePage({
  access: 'public',
  prerender: true,
  head: { description: 'Sign in to your account.', canonical: SITE.origin + '/sign-in' },
  action: {
    input: SignIn,
    // DEMO ONLY: any valid email and an 8-character password sign in. Check them against your user store here.
    handle: () => new Response(null, { status: 303, headers: { location: '/account', 'set-cookie': SIGN_IN_COOKIE } }),
  },
  component: ({ form }) => (
    <Layout current="/sign-in">
      <section class="section lp-auth">
        <div class="hero-glow" aria-hidden="true" />
        <div class="container grid gap-12 lg:grid-cols-2 lg:items-center">
          <div class="stack stack-lg">
            <SectionHeader level={1} align="start" eyebrow="Sign in" title="Welcome back" lead="Pick up where your team left off." />
            <SignInCard
              errors={{ email: form?.errors.email?.[0], password: form?.errors.password?.[0] }}
              email={typeof form?.values['email'] === 'string' ? form.values['email'] : ''}
            />
          </div>
          <div class="lp-stage">
            <TestimonialCard testimonial={TESTIMONIALS[0]!} />
          </div>
        </div>
      </section>
    </Layout>
  ),
});
