import type { Task, TaskColumn } from '../../data/tasks.js';
import { COLUMNS, TODAY } from '../../data/tasks.js';
import { formatShortDate } from '../../format.js';
import { Avatar } from '../Avatar.js';
import { Icon } from '../Icon.js';

interface KanbanCardProps {
  readonly task: Task;
  readonly onMove: (column: TaskColumn) => void;
}

/** A task card. The column select is the keyboard and touch way to move it; drag is not needed to use the board. */
export function KanbanCard({ task, onMove }: KanbanCardProps) {
  const late = task.column !== 'done' && task.due < TODAY;
  return (
    <li class="kanban-card">
      <div class="cluster" style={{ '--gap': '.375rem' }}>
        {task.tags.map((tag) => (
          <span class="chip" key={tag}>
            {tag}
          </span>
        ))}
      </div>
      <p class="kanban-card-title">{task.title}</p>
      {task.progress !== undefined ? (
        <div class="progress" role="progressbar" aria-valuenow={task.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${task.title}: ${task.progress}% done`} style={{ '--value': `${task.progress}%`, '--h': '.25rem' }} />
      ) : null}
      <div class="cluster cluster-between">
        <span class="cluster" style={{ '--gap': '.75rem' }}>
          <span class={late ? 'flex items-center gap-1 text-xs text-danger' : 'flex items-center gap-1 text-xs text-muted'}>
            <Icon name="calendar" size="sm" />
            <span class="sr-only">Due </span>
            {formatShortDate(task.due)}
          </span>
          {task.comments > 0 ? (
            <span class="flex items-center gap-1 text-xs text-muted">
              <Icon name="message-square" size="sm" />
              {task.comments}
              <span class="sr-only"> comments</span>
            </span>
          ) : null}
        </span>
        <Avatar name={task.assignee} size="xs" tone="accent" />
      </div>
      <label class="sr-only" for={`move-${task.id}`}>
        Move {task.title}
      </label>
      <select id={`move-${task.id}`} class="select" value={task.column} onChange={(event) => onMove(event.currentTarget.value as TaskColumn)}>
        {COLUMNS.map((column) => (
          <option key={column.id} value={column.id}>
            {column.label}
          </option>
        ))}
      </select>
    </li>
  );
}
