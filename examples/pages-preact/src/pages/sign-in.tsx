import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { PageHeading } from '../components/PageHeading.js';
import { SIGN_IN_COOKIE, SIGN_OUT_COOKIE } from '../session.js';

const Empty = s.object({});

const redirect = (location: string, cookie: string): Response =>
  new Response(null, { status: 303, headers: { location, 'set-cookie': cookie } });

/** Named actions: each form posts to the page with `?action=<name>`. The profile page posts to `leave`. */
export default definePage({
  access: 'public',
  title: 'Sign in',
  actions: {
    // DEMO ONLY: no password is asked. A real app checks the credentials in the `input` before it sets a session.
    enter: { input: Empty, handle: () => redirect('/users/1', SIGN_IN_COOKIE) },
    leave: { input: Empty, handle: () => redirect('/', SIGN_OUT_COOKIE) },
  },
  component: () => (
    <section class="section">
      <div class="container container-narrow stack stack-lg">
        <PageHeading
          eyebrow="Access rule"
          title="Sign in to see the profile"
          lead="The profile page is declared authenticated, so its loader did not run. A browser lands here; an API client gets a 401."
        />
        <form class="card ex-stage" method="post" action="/sign-in?action=enter">
          <div class="card-body stack">
            <p class="text-muted">This example has one visitor, Ana, and no password. The button sets the demo cookie.</p>
            <div class="form-actions">
              <button class="btn btn-primary" type="submit">
                Continue as Ana
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  ),
});
