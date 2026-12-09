import type { ComponentChildren } from 'preact';

export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger' | 'brand';

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: '',
  success: 'badge-success',
  info: 'badge-info',
  warning: 'badge-warning',
  danger: 'badge-danger',
  brand: 'badge-brand',
};

interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly dot?: boolean;
  readonly children: ComponentChildren;
}

export function Badge({ tone = 'neutral', dot = false, children }: BadgeProps) {
  const classes = ['badge', TONE_CLASS[tone], dot ? 'badge-dot' : ''].filter((part) => part !== '').join(' ');
  return <span class={classes}>{children}</span>;
}
