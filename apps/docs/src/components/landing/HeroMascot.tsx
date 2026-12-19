import { homeMascot } from '@site-data/home';

/**
 * Mascote do Tupik ao lado da cena do herói: sai de trás da janela da rota. WebP com PNG de reserva; o alt vem em
 * inglês no HTML e o script de idioma troca o aria-label (data-aria-en/pt). Flutuação só em CSS (styles/home.css),
 * desligada com prefers-reduced-motion.
 */
export function HeroMascot() {
  const { alt, webp, png, width, height } = homeMascot;
  return (
    <div class="home-mascot" data-home-mascot>
      <picture>
        <source
          type="image/webp"
          srcset={webp.map((image) => `${image.src} ${image.width}w`).join(', ')}
          sizes="(max-width: 64rem) 11rem, 16rem"
        />
        <img
          class="home-mascot__img"
          src={png}
          width={width}
          height={height}
          alt={alt.en}
          aria-label={alt.en}
          data-aria-en={alt.en}
          data-aria-pt={alt.pt}
          loading="eager"
          decoding="async"
          {...{ fetchpriority: 'low' }}
        />
      </picture>
    </div>
  );
}
