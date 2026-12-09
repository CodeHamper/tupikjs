import { ACCOUNT_STATS } from '../../data/account.js';
import { ProfileFields } from './ProfileFields.js';

/** Name, email and the static facts of the account. */
export function AccountDetails({ name, email }: { readonly name: string; readonly email: string }) {
  return (
    <div class="stack">
      <dl class="dl">
        {ACCOUNT_STATS.map((stat) => (
          <div key={stat.label}>
            <dt class="text-subtle">{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      <ProfileFields name={name} email={email} />
    </div>
  );
}
