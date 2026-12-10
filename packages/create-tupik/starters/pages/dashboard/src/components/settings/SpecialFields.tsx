import { Fragment } from 'preact';
import { Icon } from '../Icon.js';

/** Fields the Tupik UI ships beyond the basic inputs. Each is a native control; ui.js only adds the comfort. */
export function SpecialFields() {
  return (
    <div class="stack stack-lg">
      <div class="field">
        <label class="label" for="current-password">
          Current password
        </label>
        <div class="password">
          <input id="current-password" class="input" type="password" autocomplete="current-password" />
          <button class="password-toggle" type="button" data-password-toggle aria-pressed="false" aria-label="Show password" />
        </div>
      </div>

      <div class="field">
        <label class="label" for="otp-code">
          Verification code
        </label>
        <div class="otp" data-otp>
          <input id="otp-code" class="input otp-input" inputmode="numeric" maxlength={6} autocomplete="one-time-code" aria-describedby="otp-hint" />
        </div>
        <p class="hint" id="otp-hint">Six digits, sent to your phone. Paste works.</p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="field">
          <span class="label" id="seats-label">
            Seats
          </span>
          <div class="stepper" data-stepper>
            <button class="stepper-button" type="button" data-step="-1" aria-label="Remove a seat">
              <Icon name="minus" />
            </button>
            <input class="input" type="number" min={1} max={10} value={3} aria-labelledby="seats-label" />
            <button class="stepper-button" type="button" data-step="1" aria-label="Add a seat">
              <Icon name="plus" />
            </button>
          </div>
        </div>
        <div class="field">
          <span class="label" id="range-label">
            Approval range
          </span>
          <div class="range-dual" data-range-dual style={{ '--from': '20%', '--to': '70%' }} aria-labelledby="range-label">
            <input id="range-min" type="range" class="range" min={0} max={100} value={20} aria-label="Minimum amount" />
            <input id="range-max" type="range" class="range" min={0} max={100} value={70} aria-label="Maximum amount" />
          </div>
          <p class="hint">
            <output for="range-min" /> to <output for="range-max" />
          </p>
        </div>
      </div>

      <fieldset class="field">
        <legend class="label">Your rating for the onboarding</legend>
        <div class="rating">
          {[1, 2, 3, 4, 5].map((stars) => (
            <Fragment key={stars}>
              <input type="radio" id={`rate-${stars}`} name="rating" value={stars} checked={stars === 4} />
              <label for={`rate-${stars}`}>
                <span class="sr-only">{stars === 1 ? '1 star' : `${stars} stars`}</span>
              </label>
            </Fragment>
          ))}
        </div>
      </fieldset>

      <div class="field">
        <span class="label" id="tags-label">
          Labels
        </span>
        <div class="tag-input" data-tag-input data-name="labels" data-max={5}>
          <input aria-labelledby="tags-label" />
        </div>
        <p class="hint">Up to five labels. Press Enter or a comma to add one.</p>
      </div>
    </div>
  );
}
