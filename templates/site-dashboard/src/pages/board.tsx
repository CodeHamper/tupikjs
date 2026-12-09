import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { Avatar } from '../components/Avatar.js';
import { TASKS } from '../data/tasks.js';
import KanbanBoard from '../islands/KanbanBoard.js';
import ToastButton from '../islands/ToastButton.js';

const PEOPLE = ['Carla Souza', 'Rafael Mendes', 'Júlia Prado', 'Marina Alves'] as const;

export default definePage({
  access: 'authenticated',
  title: 'Board',
  head: { description: 'The spring launch board: tasks by status, with owners and due dates.' },
  component: () => (
    <Layout current="/board">
      <PageHeader
        title="Spring launch"
        description={`${TASKS.length} tasks · ${PEOPLE.length} people · due March 31`}
        actions={
          <>
            <div class="avatar-group" role="group" aria-label={`${PEOPLE.length} people on this board`}>
              {PEOPLE.map((name) => (
                <Avatar key={name} name={name} size="sm" tone="accent" />
              ))}
            </div>
            <ToastButton label="Share board" message="Link to the board copied" tone="neutral" />
          </>
        }
      />
      <KanbanBoard initial={TASKS} />
    </Layout>
  ),
});
