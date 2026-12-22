import type { ReactNode, Ref } from 'react';
import { Text as NativeText } from 'react-native';
import type { TextProps as NativeTextProps } from 'react-native';
import { webOnly } from '../a11y.js';
import type { TextRef } from '../a11y.js';
import { makeStyles } from '../theme.js';

/** Role of a text on the screen. It sets the size, the weight and, for the first three, the heading role. */
export type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'caption' | 'code';
/** Semantic colour of a text. */
export type TextTone = 'default' | 'muted' | 'subtle' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'inverse';

export interface TextProps extends Omit<NativeTextProps, 'ref'> {
  children?: ReactNode;
  /** Role of the text: `display` once per screen, `title` for a section, `heading` for a block. */
  variant?: TextVariant;
  /** Semantic colour. */
  tone?: TextTone;
  /** Weight, when the one of the variant does not fit. */
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  ref?: Ref<TextRef>;
}

const LEVEL: Partial<Record<TextVariant, number>> = { display: 1, title: 2, heading: 3 };

const useStyles = makeStyles(({ colors, fontSizes, fonts }) => {
  const sans = fonts.sans === undefined ? {} : { fontFamily: fonts.sans };
  const display = fonts.display === undefined ? {} : { fontFamily: fonts.display };
  const mono = fonts.mono === undefined ? {} : { fontFamily: fonts.mono };
  return {
    display: { ...fontSizes['3xl'], ...display, fontWeight: '700', letterSpacing: -0.6 },
    title: { ...fontSizes.xl, ...display, fontWeight: '600', letterSpacing: -0.2 },
    heading: { ...fontSizes.base, ...sans, fontWeight: '600' },
    body: { ...fontSizes.base, ...sans },
    small: { ...fontSizes.sm, ...sans },
    caption: { ...fontSizes.xs, ...sans },
    code: { ...fontSizes.sm, ...mono },
    regular: { fontWeight: '400' },
    medium: { fontWeight: '500' },
    semibold: { fontWeight: '600' },
    bold: { fontWeight: '700' },
    toneDefault: { color: colors.fg },
    toneMuted: { color: colors.fgMuted },
    toneSubtle: { color: colors.fgSubtle },
    tonePrimary: { color: colors.primary },
    toneSuccess: { color: colors.successFg },
    toneWarning: { color: colors.warningFg },
    toneDanger: { color: colors.dangerFg },
    toneInfo: { color: colors.infoFg },
    toneInverse: { color: colors.onInverse },
  };
});

const TONE = {
  default: 'toneDefault',
  muted: 'toneMuted',
  subtle: 'toneSubtle',
  primary: 'tonePrimary',
  success: 'toneSuccess',
  warning: 'toneWarning',
  danger: 'toneDanger',
  info: 'toneInfo',
  inverse: 'toneInverse',
} as const satisfies Record<TextTone, string>;

/** Text with the type scale and the colours of the theme. */
export function Text({ variant = 'body', tone = 'default', weight, style, ...rest }: TextProps): ReactNode {
  const styles = useStyles();
  const level = LEVEL[variant];
  return (
    <NativeText
      {...(level === undefined ? {} : { role: 'heading' as const, ...webOnly({ 'aria-level': level }) })}
      {...rest}
      style={[styles[variant], styles[TONE[tone]], weight === undefined ? null : styles[weight], style]}
    />
  );
}
