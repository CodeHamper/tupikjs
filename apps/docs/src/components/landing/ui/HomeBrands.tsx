import { l } from '@site-data/i18n';
import { brands } from '@site-data/ui/home';
import { T } from '../../shell/T.js';

const TEXT = {
  eyebrow: l('Theming', 'Temas'),
  title: l('Your brand in one attribute.', 'Sua marca num atributo.'),
  lead: l(
    'Palettes are generated in OKLCH from a hue, so contrast holds in light and dark. Try it: this whole page follows.',
    'As paletas nascem em OKLCH a partir de um matiz, então o contraste se mantém no claro e no escuro. Experimente: a página inteira acompanha.',
  ),
  code: '<html data-brand="violet" data-theme="dark">',
  invoice: l('Invoice #2041', 'Fatura #2041'),
  paid: l('Paid', 'Paga'),
  due: l('Due on Dec 12', 'Vence em 12 de dez.'),
  pay: l('Send reminder', 'Enviar lembrete'),
  view: l('View', 'Ver'),
  progress: l('Collected this month', 'Recebido no mês'),
};

/** Shades of the active brand, drawn as a decorative ramp above the sample card. */
const RAMP = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** Theme switcher and invoice card, rendered with the real UI components. */
export function HomeBrands() {
  return (
    <section class="section bg-dots ui-home-brands">
      <div class="container split">
        <div class="stack stack-lg" data-motion="fade-up">
          <p class="eyebrow">
            <T en={TEXT.eyebrow.en} pt={TEXT.eyebrow.pt} />
          </p>
          <h2 class="headline">
            <T en={TEXT.title.en} pt={TEXT.title.pt} />
          </h2>
          <p class="lead">
            <T en={TEXT.lead.en} pt={TEXT.lead.pt} />
          </p>
          <div class="cluster ui-home-brand-row" role="group" aria-label="Brand" data-aria-en="Brand" data-aria-pt="Marca">
            {brands.map((brand) => (
              <button
                class="btn btn-sm ui-home-brand-chip"
                type="button"
                data-brand-set={brand.id}
                aria-label={brand.label.en}
                data-aria-en={brand.label.en}
                data-aria-pt={brand.label.pt}
                data-title-en={brand.label.en}
                data-title-pt={brand.label.pt}
                title={brand.label.en}
                aria-pressed={brand.id === 'signal' ? 'true' : 'false'}
                key={brand.id}
              >
                <span class="ui-home-brand-dot" data-brand={brand.id} aria-hidden="true" />
              </button>
            ))}
          </div>
          <code class="ui-home-brand-code">{TEXT.code}</code>
        </div>
        <div class="stack ui-home-brand-stage" data-motion="fade-up" data-motion-delay="150">
          <div class="ui-home-ramp" aria-hidden="true">
            {RAMP.map((shade) => (
              <i style={`--shade: var(--tk-brand-${shade})`} key={shade} />
            ))}
          </div>
          <div class="card card-elevated">
            <div class="card-header">
              <h3 class="card-title">
                <T en={TEXT.invoice.en} pt={TEXT.invoice.pt} />
              </h3>
              <span class="badge badge-success badge-dot">
                <T en={TEXT.paid.en} pt={TEXT.paid.pt} />
              </span>
            </div>
            <div class="card-body stack">
              <div class="stat">
                <span class="stat-label">
                  <T en={TEXT.progress.en} pt={TEXT.progress.pt} />
                </span>
                <span class="stat-value">$18,240</span>
              </div>
              <div class="progress" role="progressbar" aria-valuenow={72} aria-valuemin={0} aria-valuemax={100} style="--value: 72%" />
              <p class="text-sm text-muted">
                <T en={TEXT.due.en} pt={TEXT.due.pt} />
              </p>
            </div>
            <div class="card-footer cluster cluster-end">
              <button class="btn btn-ghost btn-sm" type="button">
                <T en={TEXT.view.en} pt={TEXT.view.pt} />
              </button>
              <button class="btn btn-primary btn-sm" type="button">
                <T en={TEXT.pay.en} pt={TEXT.pay.pt} />
              </button>
            </div>
          </div>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: BRAND_SCRIPT }} />
    </section>
  );
}

const BRAND_SCRIPT = `(function(){document.addEventListener('click',function(event){var target=event.target;var button=target&&target.closest?target.closest('[data-brand-set]'):null;if(!button)return;document.documentElement.dataset.brand=button.getAttribute('data-brand-set');document.querySelectorAll('[data-brand-set]').forEach(function(node){node.setAttribute('aria-pressed',node===button?'true':'false');});});})();`;
