interface AccountPlanProps {
  readonly plan: string;
  readonly renewsOn: string;
  readonly seatsUsed: number;
  readonly seatsTotal: number;
}

/** Current plan with a ring that shows how many team seats are in use. */
export function AccountPlan({ plan, renewsOn, seatsUsed, seatsTotal }: AccountPlanProps) {
  const percent = Math.round((seatsUsed / seatsTotal) * 100);
  return (
    <aside class="card card-muted" aria-labelledby="plan-title" id="billing">
      <div class="card-body stack">
        <div class="stack stack-xs">
          <p class="text-sm text-muted">Current plan</p>
          <h2 class="card-title" id="plan-title">
            {plan}
          </h2>
        </div>
        <div class="flex items-center gap-4">
          <div
            class="progress-ring progress-ring-lg"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Team seats in use"
            style={{ '--value': `${percent}%` }}
          >
            {percent}%
          </div>
          <p class="text-sm">
            <span class="font-semibold">
              {seatsUsed} of {seatsTotal} seats
            </span>{' '}
            in use
          </p>
        </div>
        <p class="text-sm text-muted">Renews on {renewsOn}. Upgrades apply at once.</p>
        <a class="btn btn-block" href="/#pricing">
          Change plan
        </a>
      </div>
    </aside>
  );
}
