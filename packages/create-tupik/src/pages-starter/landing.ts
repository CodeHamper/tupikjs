import type { FileMap } from '../templates.js';

/** The `landing` theme: a SaaS landing page (hero, features, pricing with a billing toggle island, FAQ) and an account page. */

const CONFIG = (brand: string): string => `import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: ${JSON.stringify(brand)},
  tagline: 'One calm place for the work that moves your business.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
  { href: '/account', label: 'Account' },
];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/#faq', label: 'FAQ' },
      { href: '/account', label: 'Account' },
    ],
  },
];
`;

const DATA: FileMap = {
  'src/data/features.ts': `export interface Feature {
  readonly title: string;
  readonly description: string;
}

export const FEATURES: readonly Feature[] = [
  { title: 'Set up in minutes', description: 'Import your data from a spreadsheet and start the same afternoon.' },
  { title: 'Permissions per person', description: 'Everyone sees what their role needs and nothing more.' },
  { title: 'Numbers you can read', description: 'What came in, what is due and what is left, in one glance.' },
  { title: 'Fast by default', description: 'Pages are rendered on the server and ship JavaScript only where they need it.' },
  { title: 'Private by design', description: 'Every page declares who may open it, and secret fields never reach the HTML.' },
  { title: 'Made to grow', description: 'Start on one plan and move up when the team does, with no migration.' },
];
`,
  'src/data/plans.ts': `export interface Plan {
  readonly id: string;
  readonly name: string;
  /** Price per month when billed monthly, in dollars. */
  readonly monthly: number;
  /** Price per month when billed yearly, in dollars. */
  readonly yearly: number;
  readonly blurb: string;
  readonly perks: readonly string[];
  readonly featured: boolean;
}

export const PLANS: readonly Plan[] = [
  { id: 'start', name: 'Start', monthly: 29, yearly: 24, blurb: 'For freelancers and small projects.', perks: ['Up to 50 items a month', 'Email support'], featured: false },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 79,
    yearly: 66,
    blurb: 'For teams that ship every week.',
    perks: ['Unlimited items', 'Three team members', 'Priority support'],
    featured: true,
  },
  { id: 'scale', name: 'Scale', monthly: 199, yearly: 166, blurb: 'For several units and accounts.', perks: ['Everything in Growth', 'Roles per member', 'Dedicated contact'], featured: false },
];
`,
  'src/data/faq.ts': `export interface Question {
  readonly question: string;
  readonly answer: string;
}

export const QUESTIONS: readonly Question[] = [
  { question: 'Is there a free trial?', answer: 'Yes. Every plan starts with 14 days free and asks for no card.' },
  { question: 'Can I change plans later?', answer: 'Yes, at any time. The change applies on your next bill.' },
  { question: 'Where does my data live?', answer: 'In the region you pick at sign-up. You can export everything whenever you want.' },
  { question: 'How do I cancel?', answer: 'From the account page, in two clicks. You keep access until the end of the paid period.' },
];
`,
};

const COMPONENTS: FileMap = {
  'src/components/Hero.tsx': `export function Hero({ title, lead }: { readonly title: string; readonly lead: string }) {
  return (
    <section class="hero hero-center">
      <div class="hero-glow" aria-hidden="true" />
      <div class="container">
        <div class="hero-content">
          <span class="eyebrow">Now in preview</span>
          <h1 class="display">{title}</h1>
          <p class="lead">{lead}</p>
          <div class="hero-actions justify-center">
            <a class="btn btn-primary btn-lg" href="#pricing">
              Start free
            </a>
            <a class="btn btn-ghost btn-lg" href="#features">
              See how it works
            </a>
          </div>
          <p class="hero-note">No card required. Cancel any time.</p>
        </div>
      </div>
    </section>
  );
}
`,
  'src/components/Features.tsx': `import { FEATURES } from '../data/features.js';

export function Features() {
  return (
    <section class="section" id="features">
      <div class="container">
        <div class="section-header section-header-center">
          <span class="eyebrow">Features</span>
          <h2 class="headline">Built for the way small teams work</h2>
        </div>
        <div class="grid-auto grid-auto-sm">
          {FEATURES.map((feature) => (
            <article key={feature.title} class="card card-interactive">
              <div class="card-body stack">
                <h3 class="title">{feature.title}</h3>
                <p class="text-muted">{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
`,
  'src/components/PlanCard.tsx': `import type { Plan } from '../data/plans.js';

export type Billing = 'monthly' | 'yearly';

export function PlanCard({ plan, billing }: { readonly plan: Plan; readonly billing: Billing }) {
  return (
    <article class={plan.featured ? 'card price-card price-featured' : 'card price-card'} data-label={plan.featured ? 'Most chosen' : undefined}>
      <div class="stack stack-sm">
        <h3 class="price-name">{plan.name}</h3>
        <p class="price-amount">
          <strong>\${billing === 'monthly' ? plan.monthly : plan.yearly}</strong>
          <span>/ month</span>
        </p>
        <p class="text-sm text-muted">{plan.blurb}</p>
      </div>
      <ul class="check-list">
        {plan.perks.map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>
      <a class={plan.featured ? 'btn btn-primary btn-block' : 'btn btn-block'} href="/account">
        Start free
      </a>
    </article>
  );
}
`,
  'src/islands/PricingToggle.tsx': `import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { PlanCard } from '../components/PlanCard.js';
import type { Billing } from '../components/PlanCard.js';
import type { Plan } from '../data/plans.js';

const OPTIONS: readonly { readonly value: Billing; readonly label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

/** Island: switches every plan card between monthly and yearly prices. Props are public JSON. */
function PricingToggle({ plans }: { readonly plans: readonly Plan[] }) {
  const [billing, setBilling] = useState<Billing>('monthly');
  return (
    <div class="stack stack-lg">
      <div class="segmented justify-center" role="radiogroup" aria-label="Billing period">
        {OPTIONS.map((option) => (
          <label key={option.value}>
            <input type="radio" name="billing" checked={billing === option.value} onChange={() => setBilling(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <div class="grid-auto grid-auto-sm">
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} billing={billing} />
        ))}
      </div>
    </div>
  );
}

export default island('PricingToggle', PricingToggle);
`,
  'src/components/Pricing.tsx': `import { PLANS } from '../data/plans.js';
import PricingToggle from '../islands/PricingToggle.js';

export function Pricing() {
  return (
    <section class="section section-muted" id="pricing">
      <div class="container stack stack-lg">
        <div class="section-header section-header-center">
          <span class="eyebrow">Pricing</span>
          <h2 class="headline">Pay for the size of your team</h2>
          <p class="lead">Every plan starts with 14 days free.</p>
        </div>
        <PricingToggle plans={PLANS} />
      </div>
    </section>
  );
}
`,
  'src/components/Faq.tsx': `import { QUESTIONS } from '../data/faq.js';

export function Faq() {
  return (
    <section class="section" id="faq">
      <div class="container grid gap-10 lg:grid-cols-3">
        <div class="stack stack-sm">
          <span class="eyebrow">FAQ</span>
          <h2 class="headline">Questions before you start</h2>
        </div>
        <div class="accordion accordion-card lg:col-span-2">
          {QUESTIONS.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p class="accordion-body">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
`,
};

const PAGES: FileMap = {
  'src/pages/index.tsx': `import { definePage } from '@tupik/pages';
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
`,
  'src/pages/account.tsx': `import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Layout } from '../components/Layout.js';

// \`email\` is pii (rendered, but auditable); \`apiKey\` is secret: cut before the component sees it.
const AccountProps = classify(z.object({ name: z.string(), email: z.string(), plan: z.string(), apiKey: z.string() }), {
  email: 'pii',
  apiKey: 'secret',
});

export default definePage({
  access: 'authenticated',
  props: AccountProps,
  // DEMO DATA: replace with your account store. The loader may return \`apiKey\`; the schema removes it before rendering.
  load: () => ({ name: 'Ana', email: 'ana@example.com', plan: 'Growth', apiKey: 'DEMO_KEY_NOT_REAL' }),
  title: (account) => 'Account of ' + account.name,
  component: (account) => (
    <Layout current="/account">
      <section class="section">
        <div class="container container-narrow stack stack-lg">
          <h1 class="display">Hello, {account.name}</h1>
          <p class="text-muted">
            {account.email} · plan {account.plan}
          </p>
        </div>
      </section>
    </Layout>
  ),
});
`,
};

const TEST = `import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import account from '../src/pages/account.js';
import index from '../src/pages/index.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/account.tsx': account }, {});

describe('landing', () => {
  it('renders the landing page with the pricing island', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="PricingToggle"');
    expect(html).toContain('Questions before you start');
  });

  it('account is 401 without a session', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/account'))).status).toBe(401);
  });

  it('account renders for a session and never the secret', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/account', { headers: { cookie: 'session=demo' } }));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Hello, Ana');
    expect(html).not.toContain('DEMO_KEY_NOT_REAL');
  });
});
`;

export function landingFiles(brand: string): FileMap {
  return { 'src/config.ts': CONFIG(brand), ...DATA, ...COMPONENTS, ...PAGES, 'test/pages.test.ts': TEST };
}
