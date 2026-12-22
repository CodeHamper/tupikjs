import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { Layout } from '../components/Layout.js';
import { SectionHeader } from '../components/SectionHeader.js';
import { SITE } from '../config.js';
import { SIGN_OUT_COOKIE } from '../session.js';

export default definePage({
  access: 'public',
  title: 'Signed out',
  head: { meta: [{ name: 'robots', content: 'noindex' }] },
  // The account menu posts here: the cookie is cleared and the page opens again as a plain GET.
  action: {
    input: s.object({}),
    handle: () => new Response(null, { status: 303, headers: { location: '/sign-out', 'set-cookie': SIGN_OUT_COOKIE } }),
  },
  component: () => (
    <Layout current="/sign-out">
      <section class="section lp-auth">
        <div class="container container-narrow stack stack-lg">
          <SectionHeader level={1} eyebrow="Account" title="You are signed out" lead={`Your work stays in ${SITE.name}. Sign in again whenever you need it.`} />
          <div class="cluster justify-center">
            <a class="btn btn-primary" href="/sign-in">
              Sign in
            </a>
            <a class="btn" href="/">
              Back to home
            </a>
          </div>
        </div>
      </section>
    </Layout>
  ),
});
