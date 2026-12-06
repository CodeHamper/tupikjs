import { products } from '@site-data/family';
import { l } from '@site-data/i18n';
import { SectionHeader } from '../SectionHeader.js';
import { T } from '../T.js';

/** The three products, each with its tagline, guarantees and install command. */
export function ProductGrid() {
  return (
    <section class="section" id="products">
      <div class="container container-wide stack stack-xl">
        <SectionHeader
          center
          heading={{
            eyebrow: l('The family', 'A família'),
            title: l('Three tools, one set of rules.', 'Três ferramentas, um conjunto de regras.'),
            lead: l(
              'Each one works alone. Together they cover a web app from the API to the screen.',
              'Cada uma funciona sozinha. Juntas, cobrem um app web da API à tela.',
            ),
          }}
        />
        <div class="landing-products">
          {products.map((product) => (
            <article class="card card-interactive landing-product" data-product={product.id} key={product.id}>
              <div class="card-body stack">
                <div class="cluster cluster-between">
                  <span class="icon-box" aria-hidden="true">
                    ▪
                  </span>
                  <span class="badge badge-outline">
                    <T en={product.status.en} pt={product.status.pt} />
                  </span>
                </div>
                <h3 class="card-title landing-product-name">
                  <a class="card-link" href={product.href}>
                    {product.name}
                  </a>
                </h3>
                <p class="card-description">
                  <T en={product.tagline.en} pt={product.tagline.pt} />
                </p>
                <ul class="landing-points">
                  {product.points.map((point) => (
                    <li key={point.en}>
                      <span aria-hidden="true">✓</span>
                      <span>
                        <T en={point.en} pt={point.pt} code />
                      </span>
                    </li>
                  ))}
                </ul>
                <code class="landing-code">{product.install}</code>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
