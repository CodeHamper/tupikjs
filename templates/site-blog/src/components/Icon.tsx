import { ICONS } from '../icons.js';
import type { IconName } from '../icons.js';

interface IconProps {
  readonly name: IconName;
  readonly size?: 'sm' | 'lg';
}

/** A decorative stroke icon: the text beside it names the action, so it stays hidden from assistive technology. */
export function Icon({ name, size }: IconProps) {
  const className = size === undefined ? 'icon' : `icon icon-${size}`;
  return <svg class={className} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
