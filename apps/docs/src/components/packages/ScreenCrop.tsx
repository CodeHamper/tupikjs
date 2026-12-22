import type { PackageDemoImage } from '@site-data/package-pages/types';
import type { Localized } from '@site-data/i18n';

export interface ScreenCropProps {
  readonly image: PackageDemoImage;
  /** Posição da tela na imagem, da esquerda para a direita. */
  readonly index: number;
  /** Sem ele a tela é decorativa: o alt fica vazio. */
  readonly alt?: Localized;
  /** Na primeira dobra: baixa já e na frente das outras imagens. */
  readonly priority?: boolean;
  readonly class?: string;
}

const percent = (value: number): string => `${Math.round(value * 10000) / 100}%`;

/**
 * Uma tela recortada da imagem única com todas lado a lado: um download só para a página inteira. O alt vem em
 * inglês e o script de idioma troca o aria-label.
 */
export function ScreenCrop({ image, index, alt, priority = false, class: className }: ScreenCropProps) {
  const { src, width, height, screenWidth, gap } = image;
  return (
    <div class={`screen-crop${className ? ` ${className}` : ''}`} style={`aspect-ratio: ${screenWidth} / ${height}`}>
      <img
        src={src}
        width={width}
        height={height}
        style={`width: ${percent(width / screenWidth)}; left: -${percent((index * (screenWidth + gap)) / screenWidth)}`}
        alt={alt?.en ?? ''}
        {...(alt ? { 'aria-label': alt.en, 'data-aria-en': alt.en, 'data-aria-pt': alt.pt } : {})}
        loading={priority ? 'eager' : 'lazy'}
        {...(priority ? { fetchPriority: 'high' as const } : {})}
        decoding="async"
      />
    </div>
  );
}
