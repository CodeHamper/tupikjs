import { definePage } from '@tupik/pages';
import { CtaBand } from '../components/CtaBand.js';
import { Faq } from '../components/Faq.js';
import { Features } from '../components/Features.js';
import { Hero } from '../components/Hero.js';
import { HowItWorks } from '../components/HowItWorks.js';
import { Layout } from '../components/Layout.js';
import { LogoCloud } from '../components/LogoCloud.js';
import { Pricing } from '../components/Pricing.js';
import { Testimonials } from '../components/Testimonials.js';
import { SITE } from '../config.js';

export default definePage({
  access: 'public',
  prerender: true,
  head: {
    description: 'Tasks, approvals and numbers in one panel for small teams. Start free for 14 days.',
    canonical: SITE.origin + '/',
    meta: [
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: SITE.name },
      { property: 'og:description', content: SITE.tagline },
    ],
  },
  component: () => (
    <Layout current="/">
      <Hero title="Know what is happening, without the busywork." lead="Tasks, approvals and numbers in one panel. Your team stops switching tools and starts deciding." />
      <LogoCloud />
      <Features />
      <HowItWorks />
      <Testimonials />
      <Pricing />
      <Faq />
      <CtaBand />
    </Layout>
  ),
});
