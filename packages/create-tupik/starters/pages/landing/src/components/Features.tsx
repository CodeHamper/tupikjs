import { FEATURES } from '../data/features.js';

export function Features() {
  return (
    <section class="section" id="features">
      <div class="container">
        <div class="section-header section-header-center">
          <span class="eyebrow">Features</span>
          <h2 class="headline">Built for the way small teams work</h2>
        </div>
        <div class="grid-auto grid-auto-sm">
          {FEATURES.map((feature) => (
            <article key={feature.title} class="card card-interactive">
              <div class="card-body stack">
                <h3 class="title">{feature.title}</h3>
                <p class="text-muted">{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
