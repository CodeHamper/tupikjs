import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { AuthLayout } from '../components/AuthLayout.js';
import { SIGN_IN_COOKIE } from '../session.js';

const SignIn = classify(s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }) }), { password: 'secret' });

export default definePage({
  access: 'public',
  prerender: true,
  title: 'Sign in',
  head: { description: 'Sign in to your Studio Lume workspace.' },
  action: {
    input: SignIn,
    // DEMO ONLY: any valid email and an 8-character password sign in. Check the credentials against your store here.
    handle: () =>
      new Response(null, { status: 303, headers: { location: '/', 'set-cookie': SIGN_IN_COOKIE } }),
  },
  component: ({ form }) => (
    <AuthLayout>
      <section class="card" aria-labelledby="sign-in-title">
        <div class="card-body stack">
          <div class="stack stack-xs">
            <h1 class="headline" id="sign-in-title">
              Sign in to Studio Lume
            </h1>
            <p class="text-sm text-muted">Use the email and password you chose when you joined.</p>
          </div>
          <form method="post" action="/sign-in" class="stack">
            <div class="field">
              <label class="label" for="email">
                Email
              </label>
              <input class="input" id="email" name="email" type="email" autocomplete="email" required aria-invalid={form?.errors.email ? 'true' : undefined} />
              {form?.errors.email ? <p class="field-error">{form.errors.email[0]}</p> : null}
            </div>
            <div class="field">
              <label class="label" for="password">
                Password
              </label>
              <div class="password">
                <input class="input" id="password" name="password" type="password" autocomplete="current-password" required minLength={8} />
                <button class="password-toggle" type="button" data-password-toggle aria-pressed="false" aria-label="Show password" />
              </div>
            </div>
            <label class="choice">
              <input class="checkbox" type="checkbox" name="remember" />
              <span>Keep me signed in on this device</span>
            </label>
            <button class="btn btn-primary btn-block" type="submit">
              Sign in
            </button>
          </form>
          <p class="text-sm text-muted">
            Demo: any valid email and an 8-character password work. <a href="/verify">Verify a code instead</a>
          </p>
        </div>
      </section>
    </AuthLayout>
  ),
});
