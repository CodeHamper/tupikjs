import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { PlanCard } from '../components/PlanCard.js';
import type { Billing } from '../components/PlanCard.js';
import type { Plan } from '../data/plans.js';

const OPTIONS: readonly { readonly value: Billing; readonly label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

/** Island: switches every plan card between monthly and yearly prices. Props are public JSON. */
function PricingToggle({ plans }: { readonly plans: readonly Plan[] }) {
  const [billing, setBilling] = useState<Billing>('monthly');
  return (
    <div class="stack stack-lg">
      <div class="segmented justify-center" role="radiogroup" aria-label="Billing period">
        {OPTIONS.map((option) => (
          <label key={option.value}>
            <input type="radio" name="billing" checked={billing === option.value} onChange={() => setBilling(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <div class="grid-auto grid-auto-sm">
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} billing={billing} />
        ))}
      </div>
    </div>
  );
}

export default island('PricingToggle', PricingToggle);
