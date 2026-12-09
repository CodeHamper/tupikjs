import { Icon } from '../Icon.js';
import type { SortDirection, SortKey } from './query.js';

interface SortHeaderProps {
  readonly label: string;
  readonly sortKey: SortKey;
  readonly active: SortKey;
  readonly direction: SortDirection;
  readonly align?: 'right';
  readonly onSort: (key: SortKey) => void;
}

/** Column header whose button sorts the table; aria-sort tells screen readers which way it runs. */
export function SortHeader({ label, sortKey, active, direction, align, onSort }: SortHeaderProps) {
  const isActive = sortKey === active;
  return (
    <th scope="col" class={align === 'right' ? 'text-right' : undefined} aria-sort={isActive ? direction : 'none'}>
      <button class="btn btn-ghost btn-xs" type="button" onClick={() => onSort(sortKey)}>
        {label}
        <Icon name={isActive && direction === 'descending' ? 'chevron-down' : 'chevron-up'} size="sm" />
      </button>
    </th>
  );
}
