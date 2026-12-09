/** Read-only name and email with a link to change them in the settings. */
export function ProfileFields({ name, email }: { readonly name: string; readonly email: string }) {
  return (
    <div class="grid gap-4 sm:grid-cols-2">
      <div class="field">
        <span class="label">Full name</span>
        <p class="font-semibold">{name}</p>
      </div>
      <div class="field">
        <span class="label">Email</span>
        <p class="font-semibold">{email}</p>
      </div>
      <p class="hint sm:col-span-2">
        To change them, go to <a href="/settings">Settings</a>.
      </p>
    </div>
  );
}
