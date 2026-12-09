import type { ComponentChildren } from 'preact';
import type { IconName } from '../data/icons.js';
import { Icon } from './Icon.js';

interface EmptyStateProps {
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
  readonly actions?: ComponentChildren;
}

/** Shown where a list has nothing to show yet, or a search matched nothing. */
export function EmptyState({ icon, title, text, actions }: EmptyStateProps) {
  return (
    <section class="empty empty-dashed card-body">
      <span class="empty-icon">
        <Icon name={icon} />
      </span>
      <h2 class="empty-title">{title}</h2>
      <p class="empty-text">{text}</p>
      {actions ? <div class="cluster">{actions}</div> : null}
    </section>
  );
}
