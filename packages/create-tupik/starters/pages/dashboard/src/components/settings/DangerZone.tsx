import { WORKSPACE_DELETE } from '../../data/settings.js';
import HoldToDelete from '../../islands/HoldToDelete.js';

/** Irreversible action: hold to confirm, with the consequence stated first. */
export function DangerZone() {
  return (
    <section class="card border-danger" aria-labelledby="danger-title">
      <div class="card-body stack">
        <div class="stack stack-xs">
          <h2 class="card-title" id="danger-title">
            Delete workspace
          </h2>
          <p class="text-sm text-muted">
            Removes {WORKSPACE_DELETE.name}, its {WORKSPACE_DELETE.customers} customers and every invoice for all {WORKSPACE_DELETE.members} members. Exports you already
            downloaded are not affected.
          </p>
        </div>
        <HoldToDelete label="Hold to delete" hint="Press and hold for 1.5 seconds, or hold Enter. Let go to cancel." done="Workspace deletion started" />
      </div>
    </section>
  );
}
