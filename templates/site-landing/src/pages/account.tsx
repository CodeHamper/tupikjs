import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Layout } from '../components/Layout.js';

// `email` is pii (rendered, but auditable); `apiKey` is secret: cut before the component sees it.
const AccountProps = classify(z.object({ name: z.string(), email: z.string(), plan: z.string(), apiKey: z.string() }), {
  email: 'pii',
  apiKey: 'secret',
});

export default definePage({
  access: 'authenticated',
  props: AccountProps,
  // DEMO DATA: replace with your account store. The loader may return `apiKey`; the schema removes it before rendering.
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
