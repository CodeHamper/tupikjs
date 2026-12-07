export interface MascotProps {
  readonly size?: 'sm' | 'lg';
}

/** Decorative Tupik mascot image. */
export function Mascot({ size = 'sm' }: MascotProps) {
  const pixels = size === 'lg' ? 200 : 32;
  return (
    <img
      class={`mascot mascot--${size}`}
      src="/mascot-tupi.svg"
      width={pixels}
      height={pixels}
      alt=""
      aria-hidden="true"
      {...{ focusable: 'false' }}
      decoding="async"
      loading={size === 'lg' ? 'eager' : 'lazy'}
    />
  );
}
