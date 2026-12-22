import { QUICKSTART } from '../data/home.js';

/** Three steps for the home page: install, build, and add a page. Each step has its code with a file label. */
export function QuickStart() {
  return (
    <div class="dc-steps grid gap-6 lg:grid-cols-3">
      {QUICKSTART.map((step, index) => (
        <div key={step.title} class="card dc-step">
          <div class="card-body stack stack-sm">
            <span class="badge">Step {index + 1}</span>
            <h3 class="title">{step.title}</h3>
            <div class="code-block">
              <div class="code-block-header">
                <span>{step.file}</span>
                <button type="button" data-copy="">
                  Copy
                </button>
              </div>
              <pre tabIndex={0}>
                <code>{step.code}</code>
              </pre>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
