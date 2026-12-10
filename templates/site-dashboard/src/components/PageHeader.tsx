import type { ComponentChildren } from 'preact';

interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly actions?: ComponentChildren;
}

/** The one h1 of a page, with the lead line and the main actions. */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div class="page-header" data-motion="fade-up">
      <div>
        <h1 class="page-title">{title}</h1>
        {description ? <p class="page-description">{description}</p> : null}
      </div>
      {actions ? <div class="page-actions">{actions}</div> : null}
    </div>
  );
}
