import { initials } from '../format.js';

type AvatarTone = 'default' | 'accent' | 'neutral';

interface AvatarProps {
  readonly name: string;
  readonly tone?: AvatarTone;
  readonly size?: 'xs' | 'sm' | 'lg';
  readonly online?: boolean;
}

const TONE_CLASS: Record<AvatarTone, string> = { default: '', accent: 'avatar-accent', neutral: 'avatar-neutral' };

/** Initials avatar. Screen readers get the name, and "online", once, from the role and label. */
export function Avatar({ name, tone = 'default', size = 'sm', online }: AvatarProps) {
  const classes = ['avatar', `avatar-${size}`, TONE_CLASS[tone]].filter((part) => part !== '').join(' ');
  return (
    <span class={classes} role="img" aria-label={online ? `${name}, online` : name} title={name}>
      {initials(name)}
      {online ? <span class="avatar-status" /> : null}
    </span>
  );
}
