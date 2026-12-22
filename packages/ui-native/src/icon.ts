import type { ComponentType } from 'react';
import type { IconName } from './generated/icon-names.js';

export type { IconName } from './generated/icon-names.js';

/** What a renderer of icons receives. */
export interface IconDrawing {
  name: IconName;
  /** Side of the square, in dp. */
  size: number;
  color: string;
  /** Width of the stroke on the 24 by 24 grid of the icons. */
  strokeWidth: number;
}

/** Component that draws an icon. `svgIcons` of `@tupik/ui-native/icons` is the one for `react-native-svg`. */
export type IconRenderer = ComponentType<IconDrawing>;

/** The icons the components need, as a character, for an app with no renderer. */
export const TEXT_MARKS: Partial<Record<IconName, string>> = {
  x: '×',
  check: '✓',
  minus: '−',
  plus: '+',
  'chevron-left': '‹',
  'chevron-right': '›',
  'chevron-down': '▾',
  info: 'i',
  'check-circle': '✓',
  'alert-triangle': '!',
  'alert-octagon': '×',
};

/** Icons that point along the line of reading: mirrored in a right-to-left language. */
export const DIRECTIONAL: ReadonlySet<IconName> = new Set<IconName>(['arrow-left', 'arrow-right', 'chevron-left', 'chevron-right']);

/** Whether an icon can be drawn, with the renderer or as a character. */
export function canDraw(renderer: IconRenderer | undefined, name: IconName): boolean {
  return renderer !== undefined || TEXT_MARKS[name] !== undefined;
}
