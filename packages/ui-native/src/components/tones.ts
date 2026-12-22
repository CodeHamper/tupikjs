import type { ThemeColors } from '../tokens.js';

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

/** Mark of each status, so the meaning does not depend on the colour. */
export const STATUS_MARK: Record<StatusTone, string> = { info: 'i', success: '✓', warning: '!', danger: '×' };
