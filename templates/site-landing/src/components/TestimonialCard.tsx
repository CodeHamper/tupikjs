import type { Testimonial } from '../data/testimonials.js';
import { Icon } from './Icon.js';

const STARS = [1, 2, 3, 4, 5];

/** A quote from a customer, with five stars and the person's initials. */
export function TestimonialCard({ testimonial }: { readonly testimonial: Testimonial }) {
  return (
    <figure class="card testimonial lp-quote">
      <div class="stars" role="img" aria-label="5 stars">
        {STARS.map((star) => (
          <Icon key={star} name="star" size="fill" />
        ))}
      </div>
      <blockquote>“{testimonial.quote}”</blockquote>
      <figcaption class="person">
        <span class="avatar">{testimonial.initials}</span>
        <span>
          <span class="person-name block">{testimonial.name}</span>
          <span class="person-meta block">{testimonial.role}</span>
        </span>
      </figcaption>
    </figure>
  );
}
