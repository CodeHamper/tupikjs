import { Icon } from './Icon.js';

interface SignInCardProps {
  /** First message of each rejected field, from the page action. */
  readonly errors: Readonly<Record<string, string | undefined>>;
  /** The email typed before a rejected post. The password never comes back. */
  readonly email: string;
}

/** The sign-in form: it posts to the page, which validates it and answers with a cookie or with the messages. */
export function SignInCard({ errors, email }: SignInCardProps) {
  const emailError = errors['email'];
  const passwordError = errors['password'];
  return (
    <section class="card" aria-labelledby="sign-in-title">
      <form class="card-body stack" method="post" action="/sign-in">
        <h2 class="card-title" id="sign-in-title">
          Sign in with your email
        </h2>
        <div class="field">
          <label class="label" for="sign-in-email">
            Email
          </label>
          <input
            class="input"
            id="sign-in-email"
            name="email"
            type="email"
            autocomplete="email"
            placeholder="you@company.com"
            required
            value={email}
            aria-invalid={emailError ? 'true' : undefined}
            aria-describedby={emailError ? 'sign-in-email-error' : undefined}
          />
          {emailError ? (
            <p class="field-error" id="sign-in-email-error">
              {emailError}
            </p>
          ) : null}
        </div>
        <div class="field">
          <label class="label" for="sign-in-password">
            Password
          </label>
          <div class="password">
            <input
              class="input"
              id="sign-in-password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
              minLength={8}
              aria-invalid={passwordError ? 'true' : undefined}
              aria-describedby={passwordError ? 'sign-in-password-error' : undefined}
            />
            <button class="password-toggle" type="button" data-password-toggle aria-pressed="false" aria-label="Show password" />
          </div>
          {passwordError ? (
            <p class="field-error" id="sign-in-password-error">
              {passwordError}
            </p>
          ) : null}
        </div>
        <button class="btn btn-primary btn-block" type="submit">
          <Icon name="lock" size="sm" />
          Sign in
        </button>
        <p class="hint text-center">Demo: any email and a password of 8 characters open a sample account.</p>
      </form>
    </section>
  );
}
