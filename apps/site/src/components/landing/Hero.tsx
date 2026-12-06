import { familyHero, layers } from '@site-data/family';
import { T } from '../T.js';

/** Landing hero: the family pitch, the primary actions and the three-layer stack. */
export function Hero() {
  return (
    <section class="hero landing-hero hero-center" aria-labelledby="hero-title">
      <div class="hero-glow" aria-hidden="true" />
      <div class="hero-grid" aria-hidden="true" />
      <div class="container hero-content">
        <div class="landing-hero-copy">
          <a class="pill" href={familyHero.pill.href}>
            <span class="badge badge-brand">
              <T en={familyHero.pill.badge.en} pt={familyHero.pill.badge.pt} />
            </span>
            <T en={familyHero.pill.label.en} pt={familyHero.pill.label.pt} />
          </a>
          <h1 class="display landing-title" id="hero-title">
            <T en={familyHero.title.en} pt={familyHero.title.pt} />{' '}
            <span class="text-gradient">
              <T en={familyHero.accent.en} pt={familyHero.accent.pt} />
            </span>
          </h1>
          <p class="lead">
            <T en={familyHero.lead.en} pt={familyHero.lead.pt} code />
          </p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg btn-shine" href="#products">
              <T en="Choose where to start" pt="Escolha por onde começar" />
            </a>
            <a class="btn btn-lg" href="/docs/security/">
              <T en="Read the docs" pt="Ler a documentação" />
            </a>
          </div>
          <div class="code-block landing-install">
            <div class="code-block-header">
              <span>terminal</span>
            </div>
            <pre>
              <code>npm create tupik@latest</code>
            </pre>
          </div>
        </div>
      </div>
      <div class="container container-wide landing-shot">
        <div class="card landing-stack">
          <div class="landing-stack-bar" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <ol class="landing-stack-list">
            {layers.map((layer) => (
              <li class="landing-stack-layer" data-layer={layer.id} key={layer.id}>
                <a class="landing-stack-name" href={`/${layer.id}/`}>
                  {layer.name}
                </a>
                <code class="landing-stack-code">{layer.code}</code>
                <span class="landing-stack-guarantee">
                  <span aria-hidden="true">✓</span>
                  <T en={layer.guarantee.en} pt={layer.guarantee.pt} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
