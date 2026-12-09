import { SESSIONS } from '../data/sessions.js';
import { Icon } from './Icon.js';

/** Password, API key and the places the account is signed in. The key itself never reaches the page. */
export function AccountSecurity() {
  return (
    <section class="card" aria-labelledby="security-title" id="security">
      <div class="card-body stack">
        <div>
          <h2 class="card-title" id="security-title">
            Security
          </h2>
          <p class="card-description">How you sign in and where your account is open.</p>
        </div>
        <div class="stack">
          <div class="cluster cluster-between">
            <div>
              <p class="font-semibold">Password</p>
              <p class="hint">Last changed four months ago.</p>
            </div>
            <button class="btn btn-sm" type="button" disabled>
              Change password
            </button>
          </div>
          <div class="cluster cluster-between">
            <div>
              <p class="font-semibold">API key</p>
              <p class="hint">Keys are shown once, when you create them. A new key replaces the current one.</p>
            </div>
            <button class="btn btn-sm" type="button" disabled>
              Create new key
            </button>
          </div>
        </div>
        <div class="stack">
          <p class="font-semibold">Signed in on</p>
          <ul class="stack">
            {SESSIONS.map((session) => (
              <li key={session.device} class="cluster">
                <Icon name={session.icon} size="sm" />
                <span>
                  <span class="block font-medium">{session.device}</span>
                  <span class="hint">{session.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
