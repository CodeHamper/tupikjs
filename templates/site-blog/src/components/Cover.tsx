import { Image } from '@tupik/pages/image';

interface CoverProps {
  readonly src: string;
  readonly alt: string;
  /** Above the fold: load it at once instead of lazily. */
  readonly priority: boolean;
}

/** The cover of a post at its intrinsic 1200 by 630 size, so the card keeps its shape while the image loads. */
export function Cover({ src, alt, priority }: CoverProps) {
  return (
    <div class="card-media" style={{ '--ratio': '1200 / 630' }}>
      <Image src={src} alt={alt} width={1200} height={630} priority={priority} />
    </div>
  );
}
