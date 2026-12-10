import { Panel } from '../Panel.js';

/** forms.css and fields.css: inputs, select, textarea, checkbox, radio, switch, choice cards, field states, input groups. */
export function FormsShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="inputs-title" title="Inputs and labels" description="forms.css: field, label, label-optional, input (sizes), select, textarea, hint, field-error, field-row, input-group, input-addon, input-icon.">
        <div class="stack" role="group" aria-label="Field examples">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="field">
              <label class="label" for="ex-name">
                Name
              </label>
              <input class="input" id="ex-name" type="text" placeholder="Full name" />
              <p class="hint">Shown on invoices.</p>
            </div>
            <div class="field">
              <label class="label" for="ex-email">
                Email <span class="label-optional">Optional</span>
              </label>
              <input class="input input-sm" id="ex-email" type="email" placeholder="name@company.com" />
            </div>
            <div class="field">
              <label class="label" for="ex-amount">
                Amount
              </label>
              <div class="input-group">
                <span class="input-addon">US$</span>
                <input class="input input-lg" id="ex-amount" type="text" inputMode="decimal" value="1,240.00" />
              </div>
            </div>
            <div class="field">
              <label class="label" for="ex-search">
                Search
              </label>
              <div class="input-icon">
                <input class="input" id="ex-search" type="search" placeholder="Search" />
              </div>
            </div>
            <div class="field">
              <label class="label" for="ex-plan">
                Plan
              </label>
              <select class="select" id="ex-plan">
                <option>Start</option>
                <option selected>Growth</option>
                <option>Scale</option>
              </select>
            </div>
            <div class="field">
              <label class="label" for="ex-tax">
                Tax ID
              </label>
              <input class="input" id="ex-tax" type="text" aria-invalid="true" aria-describedby="ex-tax-error" value="12-3456" />
              <p class="field-error" id="ex-tax-error">
                Enter the full 9-digit tax ID.
              </p>
            </div>
          </div>
          <div class="field">
            <label class="label" for="ex-note">
              Note
            </label>
            <textarea class="textarea" id="ex-note" rows={3}>
              Please send the receipt to the accounting email.
            </textarea>
          </div>
          <div class="field-row">
            <span class="text-sm text-muted">Field row keeps related controls on one line.</span>
            <button class="btn btn-sm" type="button">Apply</button>
          </div>
        </div>
      </Panel>

      <Panel id="choices-title" title="Checkboxes, radios, switches and choice cards" description="forms.css: checkbox, radio, switch, choice, choice-description, choice-card, form-section, form-actions.">
        <div class="stack">
          <div class="form-section">
            <h3 class="form-section-title">Reminders</h3>
            <p class="form-section-description">Choose when customers get a reminder.</p>
          </div>
          <label class="choice">
            <input class="checkbox" type="checkbox" checked />
            <span>
              Before the due date
              <span class="choice-description">Three days before, by email.</span>
            </span>
          </label>
          <fieldset class="stack stack-sm">
            <legend class="label">Frequency</legend>
            <label class="choice">
              <input class="radio" type="radio" name="freq" checked />
              <span>Once</span>
            </label>
            <label class="choice">
              <input class="radio" type="radio" name="freq" />
              <span>Every week until paid</span>
            </label>
          </fieldset>
          <div class="list list-padded">
            <div class="list-item">
              <div class="list-item-main">
                <p class="font-semibold text-sm">Weekly summary</p>
                <p class="text-sm text-muted">Every Monday, 08:00</p>
              </div>
              <input class="switch" type="checkbox" checked aria-label="Weekly summary" />
            </div>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="choice-card">
              <input class="radio" type="radio" name="plan-card" checked />
              <span>
                <span class="font-semibold">Growth</span>
                <span class="choice-description">Up to 5 seats</span>
              </span>
            </label>
            <label class="choice-card">
              <input class="radio" type="radio" name="plan-card" />
              <span>
                <span class="font-semibold">Scale</span>
                <span class="choice-description">Unlimited seats</span>
              </span>
            </label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="button">Save</button>
            <button class="btn btn-ghost" type="button">Discard</button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
