import { brands } from '@site-data/ui/home';
import { T } from '../shell/T.js';

export interface DemoToolbarProps {
  /** Shows the replay button for animated examples. */
  readonly replay?: boolean;
}

/** Theme and brand controls above every demo stage. */
export function DemoToolbar({ replay = false }: DemoToolbarProps) {
  return (
    <div
      class="demo-toolbar"
      role="group"
      aria-label="Stage"
      data-aria-en="Stage"
      data-aria-pt="Palco"
      data-pagefind-ignore
    >
      <button
        class="btn btn-ghost btn-sm"
        type="button"
        data-stage-theme-toggle
        aria-pressed="true"
        data-dark-en="Dark"
        data-dark-pt="Escuro"
        data-light-en="Light"
        data-light-pt="Claro"
      >
        <T en="Dark" pt="Escuro" />
      </button>
      <select class="select" data-stage-brand aria-label="Brand" data-aria-en="Brand" data-aria-pt="Marca">
        {brands.map((brand) => (
          <option value={brand.id} selected={brand.id === 'signal'} data-en={brand.label.en} data-pt={brand.label.pt}>
            {brand.label.en}
          </option>
        ))}
      </select>
      {replay && (
        <button class="btn btn-ghost btn-sm demo-replay" type="button" data-stage-replay>
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          </svg>
          <T en="Replay" pt="Ver de novo" />
        </button>
      )}
    </div>
  );
}
