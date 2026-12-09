import { QUESTIONS } from '../data/faq.js';

export function Faq() {
  return (
    <section class="section" id="faq">
      <div class="container grid gap-10 lg:grid-cols-3">
        <div class="stack stack-sm">
          <span class="eyebrow">FAQ</span>
          <h2 class="headline">Questions before you start</h2>
        </div>
        <div class="accordion accordion-card lg:col-span-2">
          {QUESTIONS.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p class="accordion-body">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
