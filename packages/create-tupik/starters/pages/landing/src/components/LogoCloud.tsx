import { CUSTOMERS } from '../data/customers.js';

export function LogoCloud() {
  return (
    <section class="section-sm" aria-label="Customers">
      <div class="container stack">
        <p class="eyebrow text-center">Trusted by 4,800 small teams</p>
        <div class="logo-cloud">
          {CUSTOMERS.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
