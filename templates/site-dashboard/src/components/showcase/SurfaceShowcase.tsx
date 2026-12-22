import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

/** card.css (variants and icon boxes), content.css (accordion, code block, prose, quote, divider), effects.css. */
export function SurfaceShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="cards-title" title="Cards" description="card.css: card, card-muted, card-flat, card-elevated, card-highlight, card-interactive, card-compact, card-spacious, card-media, card-footer.">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div class="card card-flat"><div class="card-body"><p class="card-title">Flat</p><p class="card-description">No border, no shadow.</p></div></div>
          <div class="card card-elevated"><div class="card-body"><p class="card-title">Elevated</p><p class="card-description">Lifted with a shadow.</p></div></div>
          <div class="card card-muted"><div class="card-body"><p class="card-title">Muted</p><p class="card-description">Quiet background.</p></div></div>
          <div class="card card-highlight"><div class="card-body"><p class="card-title">Highlight</p><p class="card-description">For the one thing to notice.</p></div></div>
          <div class="card card-interactive"><div class="card-body"><p class="card-title">Interactive</p><p class="card-description">Hover and focus states.</p></div></div>
          <div class="card card-compact"><div class="card-body"><p class="card-title">Compact</p><p class="card-description">Less padding.</p></div></div>
        </div>
        <div class="card card-spacious mt-6">
          <div class="card-media bg-mesh" role="img" aria-label="Placeholder preview" style={{ '--ratio': '5 / 1' }} />
          <div class="card-body">
            <p class="card-title">Spacious with media</p>
            <p class="card-description">card-media takes the top edge; card-spacious adds room.</p>
          </div>
          <div class="card-footer justify-between">
            <span class="text-sm text-muted">Updated today</span>
            <a class="card-link" href="/reports">
              Open report
            </a>
          </div>
        </div>
      </Panel>

      <Panel id="icon-box-title" title="Icon boxes" description="card.css: icon-box, icon-box-neutral, icon-box-solid, icon-box-lg.">
        <div class="cluster">
          <span class="icon-box">
            <Icon name="check" />
          </span>
          <span class="icon-box icon-box-neutral">
            <Icon name="file-text" />
          </span>
          <span class="icon-box icon-box-solid">
            <Icon name="shield-check" />
          </span>
          <span class="icon-box icon-box-solid icon-box-lg">
            <Icon name="wallet" size="lg" />
          </span>
        </div>
      </Panel>

      <Panel id="content-title" title="Content" description="content.css: accordion and accordion-card, code-block, prose, quote, divider.">
        <div class="stack">
          <div class="accordion">
            <details open>
              <summary>How are late fees calculated?</summary>
              <div class="accordion-body">
                <p>A late fee is 1.5% per month on the open balance, from the day after the due date.</p>
              </div>
            </details>
          </div>
          <div class="accordion accordion-card">
            <details>
              <summary>Can a customer pay in parts?</summary>
              <div class="accordion-body">
                <p>Yes. Split the amount into up to four payments, each with its own due date.</p>
              </div>
            </details>
          </div>
          <div class="code-block">
            <div class="code-block-header">
              <span class="text-xs">Webhook payload</span>
            </div>
            <pre tabIndex={0} aria-label="Webhook payload">
              <code>{'{ "event": "invoice.paid", "number": "INV-1049" }'}</code>
            </pre>
          </div>
          <div class="prose prose-sm">
            <p>Prose sets the reading rhythm for long text: headings, lists and links keep their spacing.</p>
            <ul>
              <li>Each invoice keeps its history.</li>
              <li>Reminders go out on the day you choose.</li>
            </ul>
          </div>
          <blockquote class="quote">
            <p>The reminders paid for themselves in the first month.</p>
            <footer class="text-sm text-muted">Carla Souza, Studio Lume</footer>
          </blockquote>
          <div class="divider" role="separator" />
          <div class="divider-label">or</div>
        </div>
      </Panel>

      <Panel id="effects-title" title="Effects" description="effects.css: surface-glass, border-gradient, border-beam, bg-grid, bg-dots, bg-mesh, bg-noise, glow, text-shimmer. Use one per area.">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="surface-glass p-4 rounded-lg">
            <p class="text-sm">surface-glass</p>
          </div>
          <div class="border-gradient p-4 rounded-lg">
            <p class="text-sm">border-gradient</p>
          </div>
          <div class="border-beam p-4 rounded-lg">
            <p class="text-sm">border-beam</p>
          </div>
          <div class="bg-grid p-4 rounded-lg">
            <p class="text-sm">bg-grid</p>
          </div>
          <div class="bg-dots p-4 rounded-lg">
            <p class="text-sm">bg-dots</p>
          </div>
          <div class="bg-mesh p-4 rounded-lg">
            <p class="text-sm">bg-mesh</p>
          </div>
          <div class="bg-noise p-4 rounded-lg">
            <p class="text-sm">bg-noise</p>
          </div>
          <div class="glow p-4 rounded-lg">
            <p class="text-sm">glow</p>
          </div>
        </div>
        <p class="text-2xl font-bold mt-6 text-shimmer">text-shimmer on a headline</p>
      </Panel>
    </div>
  );
}
