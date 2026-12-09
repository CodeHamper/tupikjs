import { ICON_PATHS } from '../data/icons.js';
import type { IconName } from '../data/icons.js';

interface IconProps {
  readonly name: IconName;
  readonly size?: 'sm' | 'lg';
  /** Extra class, e.g. a motion-icon-* animation from @tupik/ui-motion. */
  readonly class?: string;
}

/** Decorative stroke icon by name; a label belongs on the button or link around it. */
export function Icon({ name, size, class: extra }: IconProps) {
  const classes = ['icon', size ? `icon-${size}` : '', extra ?? ''].filter((part) => part !== '').join(' ');
  return (
    <svg
      class={classes}
      viewBox="0 0 24 24"
      aria-hidden="true"
      // Trusted: the shapes are the constant table in data/icons.ts, never user input.
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}
