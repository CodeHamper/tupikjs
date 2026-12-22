import type { PackageDemoImage, PackageDemoScreen } from '@site-data/package-pages/types';
import { versionLabel } from '@site-data/packages';
import { T } from '../shell/T.js';
import { ScreenCrop } from './ScreenCrop.js';

export interface HeroPhonesProps {
  /** Nome no npm, mostrado na legenda com a versão. */
  readonly name: string;
  readonly image: PackageDemoImage;
  readonly screens: readonly PackageDemoScreen[];
  /** Ids das telas: esquerda, frente e direita. */
  readonly shown: readonly [string, string, string];
}

const SIDES = ['left', 'front', 'right'] as const;

/** Três telas do app no herói. São decorativas: a demonstração logo abaixo descreve cada uma. */
export function HeroPhones({ name, image, screens, shown }: HeroPhonesProps) {
  const version = versionLabel(name);
  return (
    <figure class="hero-phones">
      <div class="hero-phones__stage">
        {shown.map((id, position) => {
          const index = screens.findIndex((screen) => screen.id === id);
          if (index === -1) throw new Error(`${name}: the demo has no screen "${id}"`);
          return <ScreenCrop image={image} index={index} priority class={`hero-phones__${SIDES[position]}`} key={id} />;
        })}
      </div>
      <figcaption class="hero-phones__caption">
        <span class="hero-phones__version">
          <T en={version.en} pt={version.pt} />
        </span>
        <a href="#demo">
          <T en="Screens of the demo app" pt="Telas do app de demonstração" />
        </a>
      </figcaption>
    </figure>
  );
}
