export function Hero({ title, lead }: { readonly title: string; readonly lead: string }) {
  return (
    <section class="hero hero-center">
      <div class="hero-glow" aria-hidden="true" />
      <div class="container">
        <div class="hero-content">
          <span class="eyebrow">Now in preview</span>
          <h1 class="display">{title}</h1>
          <p class="lead">{lead}</p>
          <div class="hero-actions justify-center">
            <a class="btn btn-primary btn-lg" href="#pricing">
              Start free
            </a>
            <a class="btn btn-ghost btn-lg" href="#features">
              See how it works
            </a>
          </div>
          <p class="hero-note">No card required. Cancel any time.</p>
        </div>
      </div>
    </section>
  );
}
