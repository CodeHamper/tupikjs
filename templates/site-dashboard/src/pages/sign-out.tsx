import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { AuthLayout } from '../components/AuthLayout.js';
import { SIGN_OUT_COOKIE } from '../session.js';

export default definePage({
  access: 'public',
  title: 'Signed out',
  head: { description: 'You have signed out of Studio Lume.' },
  // POST from the account menu clears the session cookie and goes to the sign-in page.
  action: {
    input: s.object({}),
    handle: () => new Response(null, { status: 303, headers: { location: '/sign-in', 'set-cookie': SIGN_OUT_COOKIE } }),
  },
  component: () => (
    <AuthLayout>
      <section class="card" aria-labelledby="signed-out-title">
        <div class="card-body stack">
          <h1 class="headline" id="signed-out-title">
            You are signed out
          </h1>
          <p class="text-sm text-muted">Your data stays in your workspace. Sign in again whenever you need it.</p>
          <a class="btn btn-primary btn-block" href="/sign-in">
            Sign in
          </a>
        </div>
      </section>
    </AuthLayout>
  ),
});
