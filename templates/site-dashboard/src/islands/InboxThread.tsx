import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { ChatMessage, Conversation } from '../data/conversations.js';
import { Avatar } from '../components/Avatar.js';
import { Icon } from '../components/Icon.js';
import { ChatMessages } from '../components/inbox/ChatMessages.js';
import { InboxList } from '../components/inbox/InboxList.js';

/** Island: the conversation list and the open thread; a reply is appended to the thread in memory. */
export default island('InboxThread', function InboxThread({ conversations }: { readonly conversations: readonly Conversation[] }) {
  const [selected, setSelected] = useState(conversations[0]?.id ?? '');
  const [replies, setReplies] = useState<Readonly<Record<string, readonly ChatMessage[]>>>({});
  const [draft, setDraft] = useState('');
  const conversation = conversations.find((item) => item.id === selected) ?? conversations[0];
  if (!conversation) return null;
  const messages = [...conversation.messages, ...(replies[conversation.id] ?? [])];

  const send = (event: Event) => {
    event.preventDefault();
    const text = draft.trim();
    if (text === '') return;
    const next: ChatMessage = { id: `r-${Date.now()}`, from: 'me', text, time: 'Now' };
    setReplies({ ...replies, [conversation.id]: [...(replies[conversation.id] ?? []), next] });
    setDraft('');
  };

  return (
    <div class="grid gap-6 md:grid-cols-3">
      <div class="md:col-span-1">
        <InboxList conversations={conversations} selected={conversation.id} onSelect={setSelected} />
      </div>
      <section class="card md:col-span-2" aria-labelledby="thread-title">
        <div class="card-header">
          <div class="person">
            <Avatar name={conversation.name} size="sm" online={conversation.online} />
            <span class="min-w-0">
              <span class="person-name block" id="thread-title">
                {conversation.name}
              </span>
              <span class="person-meta block">{conversation.online ? 'Online' : 'Away'} · {conversation.company}</span>
            </span>
          </div>
        </div>
        <div class="card-body" role="log" aria-label={`Messages with ${conversation.name}`}>
          <ChatMessages messages={messages} initials={conversation.initials} />
        </div>
        <form class="chat-composer" onSubmit={send}>
          <label class="sr-only" for="reply">
            Reply to {conversation.name}
          </label>
          <textarea id="reply" class="textarea" rows={1} placeholder="Write a reply" value={draft} onInput={(event) => setDraft(event.currentTarget.value)} />
          <button class="btn btn-primary btn-icon" type="submit" aria-label="Send reply">
            <Icon name="send" />
          </button>
        </form>
      </section>
    </div>
  );
});
