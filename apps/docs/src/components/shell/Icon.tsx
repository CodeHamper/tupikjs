import { UI_ASSETS } from '@site-data/ui';

export interface IconProps {
  readonly name: string;
  readonly class?: string;
}

/** A Tupik UI icon from the shared sprite. */
export function Icon({ name, class: className = 'icon' }: IconProps) {
  return (
    <svg class={className} aria-hidden="true">
      <use href={`${UI_ASSETS}/icons.svg#i-${name}`} />
    </svg>
  );
}
