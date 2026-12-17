import { STEPS } from '../data/steps.js';
import { SectionHeader } from './SectionHeader.js';

export function HowItWorks() {
  return (
    <section class="section section-muted" id="how-it-works">
      <div class="container stack stack-lg">
        <SectionHeader eyebrow="How it works" title="Live in an afternoon, not a quarter" lead="Three steps from your first spreadsheet to a team that works from one place." />
        <ol class="lp-steps grid gap-6 md:grid-cols-3" data-stagger="fade-up">
          {STEPS.map((step, index) => (
            <li key={step.title} class="card lp-step">
              <div class="card-body stack">
                <span class="badge badge-brand self-start">{String(index + 1).padStart(2, '0')}</span>
                <h3 class="title">{step.title}</h3>
                <p class="text-muted">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
