import type { Plan } from '../data/plans.js';

export type Billing = 'monthly' | 'yearly';

export function PlanCard({ plan, billing }: { readonly plan: Plan; readonly billing: Billing }) {
  return (
    <article class={plan.featured ? 'card price-card lp-plan price-featured' : 'card price-card lp-plan'} data-label={plan.featured ? 'Most chosen' : undefined}>
      <div class="stack stack-sm">
        <h3 class="price-name">{plan.name}</h3>
        <p class="price-amount">
          <strong>${billing === 'monthly' ? plan.monthly : plan.yearly}</strong>
          <span>/ month</span>
        </p>
        <p class="text-sm text-muted">{plan.blurb}</p>
      </div>
      <ul class="check-list">
        {plan.perks.map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>
      <a class={plan.featured ? 'btn btn-primary btn-block' : 'btn btn-block'} href="/sign-in">
        Start free
      </a>
    </article>
  );
}
