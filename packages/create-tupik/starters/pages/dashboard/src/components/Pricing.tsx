import { PLANS } from '../data/plans.js';
import PricingToggle from '../islands/PricingToggle.js';

export function Pricing() {
  return (
    <section class="section section-muted" id="pricing">
      <div class="container stack stack-lg">
        <div class="section-header section-header-center">
          <span class="eyebrow">Pricing</span>
          <h2 class="headline">Pay for the size of your team</h2>
          <p class="lead">Every plan starts with 14 days free.</p>
        </div>
        <PricingToggle plans={PLANS} />
      </div>
    </section>
  );
}
