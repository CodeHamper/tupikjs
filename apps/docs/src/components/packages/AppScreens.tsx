import type { PackageDemo } from '@site-data/package-pages';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';
import { ScreenCrop } from './ScreenCrop.js';

export type AppScreensProps = Pick<Extract<PackageDemo, { readonly kind: 'app-screens' }>, 'image' | 'screens' | 'source'>;

/**
 * Telas de um app, uma de cada vez em tamanho legível. A escolha é um grupo de rádios nativo: funciona sem JavaScript
 * e com as setas do teclado, e o CSS mostra o painel do rádio marcado, que vem logo depois dele no HTML.
 */
export function AppScreens({ image, screens, source }: AppScreensProps) {
  return (
    <div class="stack stack-lg">
      <div
        class="app-screens"
        role="radiogroup"
        aria-label="Screen of the demo app"
        data-aria-en="Screen of the demo app"
        data-aria-pt="Tela do app de demonstração"
      >
        {screens.map(({ id, title, alt, text, uses, source: file }, index) => (
          <div class="app-screens__item" style={`--row: ${index + 1}; --cell-row: ${Math.floor(index / 2) + 1}; --cell-col: ${(index % 2) + 1}`} key={id}>
            <input class="app-screens__input" type="radio" name="app-screen" id={`screen-${id}`} checked={index === 0} />
            <label class="app-screens__label" for={`screen-${id}`}>
              <span class="app-screens__index" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <T en={title.en} pt={title.pt} />
            </label>
            <div class="app-screens__panel">
              <ScreenCrop image={image} index={index} alt={alt} class="app-screens__frame" />
              <div class="app-screens__about">
                <h3 class="card-title">
                  <T en={title.en} pt={title.pt} />
                </h3>
                <p class="text-muted">
                  <T en={text.en} pt={text.pt} code />
                </p>
                <p class="app-screens__uses-title text-sm">
                  <T en="Components on this screen" pt="Componentes desta tela" />
                </p>
                <ul class="part-list">
                  {uses.map((name) => (
                    <li class="chip" key={name}>
                      <code>{name}</code>
                    </li>
                  ))}
                </ul>
                <a class="btn btn-link btn-sm app-screens__file" href={file.href}>
                  <T en={file.label.en} pt={file.label.pt} />
                  <Icon name="arrow-right" class="icon icon-sm" />
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p class="cluster app-screens__source">
        <a class="btn btn-link" href={source.href}>
          <T en={source.label.en} pt={source.label.pt} />
          <Icon name="arrow-right" />
        </a>
      </p>
    </div>
  );
}
