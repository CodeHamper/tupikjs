import type { Task, TaskColumn } from '../../data/tasks.js';
import { COLUMNS } from '../../data/tasks.js';
import { KanbanCard } from './KanbanCard.js';

interface KanbanColumnProps {
  readonly column: TaskColumn;
  readonly tasks: readonly Task[];
  readonly onMove: (taskId: string, column: TaskColumn) => void;
}

/** One status column with its count and cards. */
export function KanbanColumn({ column, tasks, onMove }: KanbanColumnProps) {
  const meta = COLUMNS.find((item) => item.id === column);
  return (
    <section class="kanban-column" aria-label={`${meta?.label ?? column}, ${tasks.length} tasks`}>
      <header class="kanban-header">
        <span class={meta?.tone ?? 'badge'}>{meta?.label}</span>
        <span class="text-xs text-subtle font-medium">{tasks.length}</span>
      </header>
      <ul class="kanban-cards">
        {tasks.map((task) => (
          <KanbanCard key={task.id} task={task} onMove={(next) => onMove(task.id, next)} />
        ))}
      </ul>
    </section>
  );
}
