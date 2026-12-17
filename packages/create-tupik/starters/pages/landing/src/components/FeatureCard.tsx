import type { Feature } from '../data/features.js';
import { Icon } from './Icon.js';

const SIZE_CLASS: Readonly<Record<Feature['size'], string>> = {
  wide: 'card lp-feature bento-wide',
  half: 'card lp-feature bento-half',
  normal: 'card lp-feature',
};

/** One bento card: icon, title, text and, for the wide card, a short list. */
export function FeatureCard({ feature }: { readonly feature: Feature }) {
  return (
    <article class={SIZE_CLASS[feature.size]}>
      <div class="card-body stack">
        <span class="icon-box">
          <Icon name={feature.icon} />
        </span>
        <h3 class="title">{feature.title}</h3>
        <p class="text-muted">{feature.description}</p>
        {feature.highlights === undefined ? null : (
          <ul class="check-list">
            {feature.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
