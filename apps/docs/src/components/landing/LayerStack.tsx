import type { Layer } from '@site-data/family';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/** The three layers of the family, from the route to the pixel. */
export function LayerStack({ layers }: { readonly layers: readonly Layer[] }) {
  return (
    <div class="card landing-stack">
      <div class="landing-stack-bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <ol class="landing-stack-list">
        {layers.map((layer) => (
          <li class="landing-stack-layer" data-layer={layer.id} key={layer.id}>
            <a class="landing-stack-name" href={`/${layer.id}/`}>
              {layer.name}
            </a>
            <code class="landing-stack-code">{layer.code}</code>
            <span class="landing-stack-guarantee">
              <Icon name="shield-check" class="icon icon-sm" />
              <T en={layer.guarantee.en} pt={layer.guarantee.pt} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
