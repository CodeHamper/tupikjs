import { FEATURES } from '../data/features.js';
import { FeatureCard } from './FeatureCard.js';
import { SectionHeader } from './SectionHeader.js';

export function Features() {
  return (
    <section class="section" id="features">
      <div class="container stack stack-lg">
        <SectionHeader eyebrow="Features" title="One place for the work that moves" lead="Fewer tabs, fewer copies, and a clear view of what needs attention today." />
        <div class="bento lp-bento" data-stagger="fade-up">
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} feature={feature} />
          ))}
        </div>
      </div>
    </section>
  );
}
