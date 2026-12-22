/**
 * The icons of `@tupik/ui-icons` drawn with `react-native-svg`, an optional peer: only an app that imports
 * `@tupik/ui-native/icons` needs it installed.
 */
import type { ReactNode } from 'react';
import { Path, Svg } from 'react-native-svg';
import { iconPaths } from './generated/icon-paths.js';
import type { IconDrawing, IconName } from './icon.js';

/** Every icon name, for a picker or a search. */
export const iconNames = Object.keys(iconPaths) as readonly IconName[];

/** Renderer for the `icons` of `ThemeProvider`. */
export function svgIcons({ name, size, color, strokeWidth }: IconDrawing): ReactNode {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={iconPaths[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
