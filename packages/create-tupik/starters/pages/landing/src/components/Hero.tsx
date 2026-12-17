import { Icon } from './Icon.js';
import { ProductMockup } from './ProductMockup.js';

interface HeroProps {
  readonly title: string;
  readonly lead: string;
}

/** Headline and actions on the left, the product mockup on the right. */
export function Hero({ title, lead }: HeroProps) {
  return (
    <section class="hero lp-hero">
      <div class="hero-glow" aria-hidden="true" />
      <div class="hero-grid" aria-hidden="true" />
      <div class="container grid gap-12 lg:grid-cols-2 lg:items-center">
        <div class="hero-content" data-motion="fade-up">
          <a class="pill" href="/#features">
            <span class="badge badge-brand">New</span>
            Shared views for every team
          </a>
          <h1 class="display lp-title">{title}</h1>
          <p class="lead">{lead}</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/#pricing">
              Start free for 14 days
            </a>
            <a class="btn btn-lg" href="/#how-it-works">
              See how it works
              <Icon name="arrow-right" />
            </a>
          </div>
          <p class="hero-note">No card required. Cancel any time.</p>
        </div>
        <div class="lp-stage">
          <ProductMockup />
        </div>
      </div>
    </section>
  );
}
