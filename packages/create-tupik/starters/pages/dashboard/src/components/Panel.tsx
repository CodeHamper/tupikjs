import type { ComponentChildren } from 'preact';

interface PanelProps {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  /** Buttons or links shown in the header, right side. */
  readonly actions?: ComponentChildren;
  readonly footer?: ComponentChildren;
  readonly children: ComponentChildren;
  /** Cards whose body is a table or a chart: no inner padding. */
  readonly flush?: boolean;
  readonly class?: string;
}

/** A titled card: header (title, description, actions), body and an optional footer. */
export function Panel({ id, title, description, actions, footer, children, flush = false, class: extra }: PanelProps) {
  return (
    <section class={['card', extra ?? ''].filter((part) => part !== '').join(' ')} aria-labelledby={id}>
      <div class="card-header">
        <div>
          <h2 class="card-title" id={id}>
            {title}
          </h2>
          {description ? <p class="card-description">{description}</p> : null}
        </div>
        {actions ? <div class="cluster" style={{ '--gap': '.5rem' }}>{actions}</div> : null}
      </div>
      <div class={flush ? undefined : 'card-body'}>{children}</div>
      {footer ? <div class="card-footer justify-between flex-wrap">{footer}</div> : null}
    </section>
  );
}
