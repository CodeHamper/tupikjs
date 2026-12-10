import { ICONS } from '../data/icons.js';
import type { IconName } from '../data/icons.js';

const SIZE_CLASS = { sm: 'icon icon-sm', lg: 'icon icon-lg', fill: 'icon icon-fill' } as const;

/** Stroke icon from `@tupik/ui-icons`, drawn inline. The name is typed, so a misspelled icon fails the typecheck. */
export function Icon({ name, size }: { readonly name: IconName; readonly size?: keyof typeof SIZE_CLASS }) {
  return <svg class={size ? SIZE_CLASS[size] : 'icon'} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
