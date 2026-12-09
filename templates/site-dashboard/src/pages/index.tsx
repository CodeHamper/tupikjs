import { definePage } from '@tupik/pages';
import { Faq } from '../components/Faq.js';
import { Features } from '../components/Features.js';
import { Hero } from '../components/Hero.js';
import { Layout } from '../components/Layout.js';
import { Pricing } from '../components/Pricing.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/">
      <Hero title="Know what is happening, without the busywork." lead="Everything your team needs in one panel. Less switching, fewer surprises." />
      <Features />
      <Pricing />
      <Faq />
    </Layout>
  ),
});
