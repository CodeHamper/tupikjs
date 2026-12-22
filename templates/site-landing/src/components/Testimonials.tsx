import { TESTIMONIALS } from '../data/testimonials.js';
import { Icon } from './Icon.js';
import { SectionHeader } from './SectionHeader.js';
import { TestimonialCard } from './TestimonialCard.js';

/**
 * Customer quotes in a row that scrolls with a finger, the wheel or the arrow keys, with no script. ui.js adds the
 * buttons and the count. It never moves on its own. `--slide` in design/sections.css sets how many fit.
 */
export function Testimonials() {
  return (
    <section class="section">
      <div class="container stack stack-lg">
        <SectionHeader eyebrow="Customers" title="Teams that stopped chasing status" />
        <div class="carousel lp-quotes" data-carousel="" role="group" aria-label="Customer quotes">
          <ul class="carousel-track list-none p-0" tabIndex={0} aria-label="Customer quotes">
            {TESTIMONIALS.map((testimonial) => (
              <li key={testimonial.name}>
                <TestimonialCard testimonial={testimonial} />
              </li>
            ))}
          </ul>
          <div class="carousel-controls">
            <p class="carousel-status" aria-live="polite" />
            <button class="btn btn-icon" type="button" data-carousel-step="-1" aria-label="Previous quote">
              <Icon name="chevron-left" />
            </button>
            <button class="btn btn-icon" type="button" data-carousel-step="1" aria-label="Next quote">
              <Icon name="chevron-right" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
