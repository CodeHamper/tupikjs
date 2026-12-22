import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { NotificationCenter } from '../components/inbox/NotificationCenter.js';
import { PageHeader } from '../components/PageHeader.js';
import { CONVERSATIONS } from '../data/conversations.js';
import InboxThread from '../islands/InboxThread.js';

export default definePage({
  access: 'authenticated',
  title: 'Inbox',
  head: { description: 'Conversations with customers and your team, with the notification center below them.' },
  component: () => (
    <Layout current="/inbox">
      <PageHeader title="Inbox" description="Conversations with customers and your team." />
      <div class="stack stack-lg">
        <InboxThread conversations={CONVERSATIONS} />
        <NotificationCenter />
      </div>
    </Layout>
  ),
});
