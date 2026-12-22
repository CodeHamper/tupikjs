/**
 * Design tokens as plain data, with no React and no React Native import: usable in a config file, a test or a script.
 * The values come from `packages/ui/ui.config.mjs`, the same source as the CSS of `@tupik/ui`.
 */
import { brandColors, colors, fontSizes, motion, radius, shadows, space } from './generated/tokens.js';

export { brandColors, colors, fontSizes, motion, radius, shadows, space };

/** A resolved colour scheme. */
export type ColorScheme = keyof typeof colors;
/** A brand preset: only the hue and the chroma of the brand palette change. */
export type Brand = keyof typeof brandColors;
/** Name of a semantic colour. */
export type ColorName = keyof (typeof colors)['light'];
/** Every semantic colour of a scheme, as hex strings. */
export type ThemeColors = Readonly<Record<ColorName, string>>;
/** Step of the spacing scale (`4` is 16 dp). */
export type SpaceStep = keyof typeof space;
/** Name of a corner radius. */
export type RadiusName = keyof typeof radius;
/** Step of the type scale. */
export type FontSizeName = keyof typeof fontSizes;
/** Name of an elevation shadow. */
export type ShadowName = keyof (typeof shadows)['light'];

/** The brand presets, in the order of the web configuration. */
export const brands = Object.keys(brandColors) as readonly Brand[];

/** The colours of a scheme with a brand preset applied. */
export function resolveColors(scheme: ColorScheme, brand: Brand = 'signal'): ThemeColors {
  return { ...colors[scheme], ...brandColors[brand][scheme] };
}
