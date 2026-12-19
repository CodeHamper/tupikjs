import { brands } from '@site-data/ui/home';

/** Brand chips: each button sets `data-brand` on `<html>`, so the whole page follows the chosen palette. */
export function BrandChips() {
  return (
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
  );
}

/** One listener for every chip on the page; it also keeps `aria-pressed` in sync when chips appear in two places. */
export const BRAND_SCRIPT = `(function(){document.addEventListener('click',function(event){var target=event.target;var button=target&&target.closest?target.closest('[data-brand-set]'):null;if(!button)return;var brand=button.getAttribute('data-brand-set');document.documentElement.dataset.brand=brand;document.querySelectorAll('[data-brand-set]').forEach(function(node){node.setAttribute('aria-pressed',node.getAttribute('data-brand-set')===brand?'true':'false');});});})();`;
