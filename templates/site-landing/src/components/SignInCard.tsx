import { Icon } from './Icon.js';

/** Sign-in fields with no real check. The button opens the sample account; a real form would post to the server. */
export function SignInCard() {
  return (
    <section class="card" aria-labelledby="sign-in-title">
      <div class="card-body stack">
        <h2 class="card-title" id="sign-in-title">
          Sign in with your email
        </h2>
        <div class="field">
          <label class="label" for="sign-in-email">
            Email
          </label>
          <input class="input" id="sign-in-email" type="email" autocomplete="email" placeholder="you@company.com" />
        </div>
        <div class="field">
          <label class="label" for="sign-in-password">
            Password
          </label>
          <input class="input" id="sign-in-password" type="password" autocomplete="current-password" />
        </div>
        <a class="btn btn-primary btn-block" href="/account">
          <Icon name="lock" size="sm" />
          Sign in
        </a>
        <p class="hint text-center">Demo: this opens a sample account. Nothing is sent or checked.</p>
      </div>
    </section>
  );
}
