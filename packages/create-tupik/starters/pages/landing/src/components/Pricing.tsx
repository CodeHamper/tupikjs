import { PLANS } from '../data/plans.js';
import PricingToggle from '../islands/PricingToggle.js';
import { SectionHeader } from './SectionHeader.js';

export function Pricing() {
  return (
    <section class="section section-muted" id="pricing">
      <div class="container stack stack-lg">
        <SectionHeader eyebrow="Pricing" title="Pay for the size of your team" lead="Every plan starts with 14 days free. Change plans at any time." />
        <PricingToggle plans={PLANS} />
      </div>
    </section>
  );
}
