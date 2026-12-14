import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { AuthLayout } from '../components/AuthLayout.js';
import { ACCOUNT } from '../data/account.js';
import { SIGN_IN_COOKIE } from '../session.js';
import ToastButton from '../islands/ToastButton.js';

// `check` returns the message to show; `pattern` alone would say "does not match the expected format".
const VerifyCode = s.object({ code: s.string({ check: (value) => (/^\d{6}$/.test(value) ? undefined : 'Enter the six digits') }) });

export default definePage({
  access: 'public',
  prerender: true,
  title: 'Verify your code',
  head: { description: 'Enter the six-digit code we sent to confirm it is you.' },
  action: {
    input: VerifyCode,
    // DEMO ONLY: any six digits sign in. Check the code against the one you sent here.
    handle: () => new Response(null, { status: 303, headers: { location: '/', 'set-cookie': SIGN_IN_COOKIE } }),
  },
  component: ({ form }) => (
    <AuthLayout>
      <section class="card" aria-labelledby="verify-title">
        <form class="card-body stack" method="post" action="/verify">
          <div class="stack stack-xs">
            <h1 class="headline" id="verify-title">
              Check your code
            </h1>
            <p class="text-sm text-muted">We sent a six-digit code to {ACCOUNT.email}. It expires in 10 minutes.</p>
          </div>
          <div class="field">
            <label class="label" for="code">
              Verification code
            </label>
            <div class="otp" data-otp>
              <input
                id="code"
                class="input otp-input"
                name="code"
                inputmode="numeric"
                maxLength={6}
                autocomplete="one-time-code"
                aria-invalid={form?.errors.code ? 'true' : undefined}
                aria-describedby="code-hint"
              />
            </div>
            {form?.errors.code ? (
              <p class="field-error" role="alert">
                {form.errors.code[0]}
              </p>
            ) : (
              <p class="hint" id="code-hint">
                Paste works. The code is read from the message when your phone allows it.
              </p>
            )}
          </div>
          <button class="btn btn-primary btn-block" type="submit">
            Verify and continue
          </button>
          <div class="cluster cluster-between text-sm">
            <ToastButton label="Send a new code" message="A new code was sent" tone="neutral" />
            <a href="/sign-in">Back to sign in</a>
          </div>
        </form>
      </section>
    </AuthLayout>
  ),
});
