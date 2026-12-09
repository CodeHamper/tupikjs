import { TESTIMONIALS } from '../data/testimonials.js';
import { SectionHeader } from './SectionHeader.js';
import { TestimonialCard } from './TestimonialCard.js';

export function Testimonials() {
  return (
    <section class="section">
      <div class="container stack stack-lg">
        <SectionHeader eyebrow="Customers" title="Teams that stopped chasing status" />
        <div class="grid gap-6 md:grid-cols-3" data-stagger="fade-up">
          {TESTIMONIALS.map((testimonial) => (
            <TestimonialCard key={testimonial.name} testimonial={testimonial} />
          ))}
        </div>
      </div>
    </section>
  );
}
