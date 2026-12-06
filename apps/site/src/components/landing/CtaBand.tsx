import { REPO_URL } from '@site-data/site';
import { T } from '../T.js';

/** Final call to action, on the brand band. */
export function CtaBand() {
  return (
    <section class="section">
      <div class="container">
        <div class="cta-band cta-band-brand bg-noise">
          <h2 class="headline">
            <T en="Start with one. Add the others when you need them." pt="Comece com um. Some os outros quando precisar." />
          </h2>
          <p class="lead">
            <T
              en="A new project comes with the rules, the tests and the files your agent reads."
              pt="Um projeto novo já vem com as regras, os testes e os arquivos que o seu agente lê."
            />
          </p>
          <div class="hero-actions">
            <a class="btn btn-inverse btn-lg" href="/docs/security/">
              <T en="Create a project" pt="Criar um projeto" />
            </a>
            <a class="btn btn-lg landing-cta-ghost" href={REPO_URL}>
              <T en="See it on GitHub" pt="Ver no GitHub" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
