import { QUESTIONS } from '../data/faq.js';

export function Faq() {
  return (
    <section class="section lp-faq" id="faq">
      <div class="container grid gap-10 lg:grid-cols-3">
        <div class="stack stack-sm">
          <span class="eyebrow lp-kicker">FAQ</span>
          <h2 class="headline">Questions before you start</h2>
          <p class="text-muted">Still stuck? Write to the team and get an answer within one business day.</p>
        </div>
        <div class="accordion accordion-card lg:col-span-2">
          {QUESTIONS.map((item, index) => (
            <details key={item.question} open={index === 0}>
              <summary>{item.question}</summary>
              <p class="accordion-body">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
