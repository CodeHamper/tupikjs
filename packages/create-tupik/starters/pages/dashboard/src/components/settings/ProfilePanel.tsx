import ToastButton from '../../islands/ToastButton.js';
import { Panel } from '../Panel.js';

/** Profile tab: name, role and bio, saved with a confirmation toast. */
export function ProfilePanel() {
  return (
    <Panel id="profile-title" title="Profile" description="This is how your team sees you across Studio Lume.">
      <div class="stack">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="field">
            <label class="label" for="name">
              Full name
            </label>
            <input class="input" id="name" type="text" value="Carla Souza" autocomplete="name" />
          </div>
          <div class="field">
            <label class="label" for="role">
              Role
            </label>
            <select class="select" id="role">
              <option selected>Owner</option>
              <option>Manager</option>
              <option>Accountant</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label class="label" for="bio">
            Short bio <span class="label-optional">Optional</span>
          </label>
          <textarea class="textarea" id="bio" rows={3} aria-describedby="bio-hint">
            Runs the finance area of Studio Lume.
          </textarea>
          <p class="hint" id="bio-hint">
            Up to 160 characters, shown to the team.
          </p>
        </div>
        <div class="form-actions">
          <ToastButton label="Save profile" message="Profile saved" />
        </div>
      </div>
    </Panel>
  );
}
