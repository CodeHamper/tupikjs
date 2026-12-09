import { SITE } from '../config.js';

interface AccountProfileProps {
  readonly name: string;
  readonly email: string;
  readonly company: string;
}

/** Profile fields. Saving needs the account store, so the button stays disabled in this starter. */
export function AccountProfile({ name, email, company }: AccountProfileProps) {
  return (
    <section class="card" aria-labelledby="profile-title" id="profile">
      <div class="card-body stack">
        <div>
          <h2 class="card-title" id="profile-title">
            Profile
          </h2>
          <p class="card-description">This is how your team sees you on {SITE.name}.</p>
        </div>
        <div class="grid gap-4 items-start sm:grid-cols-2">
          <div class="field">
            <label class="label" for="full-name">
              Full name
            </label>
            <input class="input" id="full-name" type="text" value={name} autocomplete="name" />
          </div>
          <div class="field">
            <label class="label" for="email">
              Email
            </label>
            <input class="input" id="email" type="email" value={email} autocomplete="email" aria-describedby="email-hint" />
            <p class="hint" id="email-hint">
              Verified. Changing it sends a code to the new address.
            </p>
          </div>
          <div class="field sm:col-span-2">
            <label class="label" for="company">
              Company
            </label>
            <input class="input" id="company" type="text" value={company} autocomplete="organization" />
          </div>
        </div>
        <div class="cluster items-center">
          <button class="btn btn-primary" type="button" disabled>
            Save profile
          </button>
          <p class="hint">Saving opens once the account store is connected.</p>
        </div>
      </div>
    </section>
  );
}
