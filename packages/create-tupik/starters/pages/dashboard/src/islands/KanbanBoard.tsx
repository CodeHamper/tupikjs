import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { COLUMNS } from '../data/tasks.js';
import type { Task, TaskColumn } from '../data/tasks.js';
import { KanbanColumn } from '../components/board/KanbanColumn.js';

/** Island: the task board. Moving a card between columns is local state (saved to an API in a real app). */
export default island('KanbanBoard', function KanbanBoard({ initial }: { readonly initial: readonly Task[] }) {
  const [tasks, setTasks] = useState<readonly Task[]>(initial);

  const move = (taskId: string, column: TaskColumn) => {
    setTasks(tasks.map((task) => (task.id === taskId ? { ...task, column } : task)));
  };

  return (
    <div class="kanban" role="group" aria-label="Task board">
      {COLUMNS.map((column) => (
        <KanbanColumn key={column.id} column={column.id} tasks={tasks.filter((task) => task.column === column.id)} onMove={move} />
      ))}
    </div>
  );
});
