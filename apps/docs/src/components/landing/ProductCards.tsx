import { PRODUCT_FAMILY_BY_GROUP } from '@site-data/families';
import type { Heading, Product } from '@site-data/landing';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface ProductCardsProps {
  readonly heading: Heading;
  readonly products: readonly Product[];
  readonly id?: string;
}

/** The family products, each with its tagline, guarantees and install command, in its family colour. */
export function ProductCards({ heading, products, id }: ProductCardsProps) {
  return (
    <Section class="section" containerClass="container container-wide stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <div class="landing-products" data-stagger="fade-up">
        {products.map((product) => (
          <article
            class="card card-interactive landing-product"
            data-product={product.id}
            data-family={PRODUCT_FAMILY_BY_GROUP[product.id]}
            key={product.id}
          >
            <div class="card-body landing-product-body">
              <div class="cluster cluster-between">
                <span class="icon-box landing-product-icon">
                  <Icon name={product.icon} />
                </span>
                <span class="badge badge-outline">
                  <T en={product.status.en} pt={product.status.pt} />
                </span>
              </div>
              <div class="landing-product-intro">
                <h3 class="card-title landing-product-name">
                  <a class="card-link" href={product.href}>
                    {product.name}
                  </a>
                </h3>
                <p class="card-description">
                  <T en={product.tagline.en} pt={product.tagline.pt} />
                </p>
              </div>
              <ul class="landing-points">
                {product.points.map((point) => (
                  <li key={point.en}>
                    <Icon name="check" class="icon icon-sm" />
                    <span>
                      <T en={point.en} pt={point.pt} code />
                    </span>
                  </li>
                ))}
              </ul>
              <code class="landing-product-install">
                <span class="landing-product-prompt" aria-hidden="true">
                  $
                </span>
                {product.install}
              </code>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
