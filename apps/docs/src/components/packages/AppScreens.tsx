import type { PackageDemo } from '@site-data/package-pages';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export type AppScreensProps = Pick<Extract<PackageDemo, { readonly kind: 'app-screens' }>, 'image' | 'screens' | 'source'>;

const percent = (value: number): string => `${Math.round(value * 10000) / 100}%`;

/**
 * Telas de um app, recortadas de uma única imagem com as telas lado a lado: um download só, e cada tela com
 * legenda e texto alternativo próprios. O alt vem em inglês e o script de idioma troca o aria-label.
 */
export function AppScreens({ image, screens, source }: AppScreensProps) {
  const { src, width, height, screenWidth, gap } = image;
  return (
    <div class="stack stack-lg">
      <ul class="app-screens">
        {screens.map(({ id, title, alt }, index) => (
          <li key={id}>
            <figure class="app-screens__item">
              <div class="app-screens__frame" style={`aspect-ratio: ${screenWidth} / ${height}`}>
                <img
                  src={src}
                  width={width}
                  height={height}
                  style={`width: ${percent(width / screenWidth)}; left: -${percent((index * (screenWidth + gap)) / screenWidth)}`}
                  alt={alt.en}
                  aria-label={alt.en}
                  data-aria-en={alt.en}
                  data-aria-pt={alt.pt}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <figcaption class="text-sm text-muted">
                <T en={title.en} pt={title.pt} />
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <p class="cluster app-screens__source">
        <a class="btn btn-link" href={source.href}>
          <T en={source.label.en} pt={source.label.pt} />
          <Icon name="arrow-right" />
        </a>
      </p>
    </div>
  );
}
