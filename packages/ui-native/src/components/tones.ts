import type { IconName } from '../icon.js';
import type { ThemeColors } from '../tokens.js';
import type { TextTone } from './Text.js';

/** Meaning of a status colour. */
export type StatusTone = 'info' | 'success' | 'warning' | 'danger';

export interface TonePaint {
  background: string;
  text: string;
  border: string;
  accent: string;
}

/** Soft background, text, outline and accent of a status, the same as badge.css and alert.css. */
export function statusPaint(colors: ThemeColors, tone: StatusTone): TonePaint {
  return {
    background: colors[`${tone}Soft`],
    text: colors[`${tone}Fg`],
    border: colors[`${tone}Border`],
    accent: colors[tone],
  };
}

/** Icon of each status, so the meaning does not depend on the colour. */
export const STATUS_ICON: Readonly<Record<StatusTone, IconName>> = {
  info: 'info',
  success: 'check-circle',
  warning: 'alert-triangle',
  danger: 'alert-octagon',
};

const TONE_COLOR = {
  default: 'fg',
  muted: 'fgMuted',
  subtle: 'fgSubtle',
  primary: 'primary',
  success: 'successFg',
  warning: 'warningFg',
  danger: 'dangerFg',
  info: 'infoFg',
  inverse: 'onInverse',
} as const satisfies Record<TextTone, keyof ThemeColors>;

/** Colour of a text or of an icon with a tone. */
export function toneColor(colors: ThemeColors, tone: TextTone): string {
  return colors[TONE_COLOR[tone]];
}
