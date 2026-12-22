import { useEffect, useRef, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { ChatMessage, Conversation } from '../data/conversations.js';
import { Avatar } from '../components/Avatar.js';
import { Icon } from '../components/Icon.js';
import { ChatMessages } from '../components/inbox/ChatMessages.js';
import { InboxList } from '../components/inbox/InboxList.js';

/**
 * Island: the conversation list and the open thread, two panes with a divider ui.js makes draggable (stacked on phones).
 * Enter sends a reply and Shift+Enter breaks the line (data-composer); the reply is appended to the thread in memory.
 */
export default island('InboxThread', function InboxThread({ conversations }: { readonly conversations: readonly Conversation[] }) {
  const [selected, setSelected] = useState(conversations[0]?.id ?? '');
  const [replies, setReplies] = useState<Readonly<Record<string, readonly ChatMessage[]>>>({});
  const [draft, setDraft] = useState('');
  const [read, setRead] = useState<readonly string[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const conversation = conversations.find((item) => item.id === selected) ?? conversations[0];
  const messages = conversation ? [...conversation.messages, ...(replies[conversation.id] ?? [])] : [];

  // The newest message stays in view after a reply and when another conversation opens; the page itself does not move.
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [conversation?.id, messages.length]);

  if (!conversation) return null;

  const open = (id: string) => {
    setSelected(id);
    setRead([...read, id]);
  };
  const send = (event: Event) => {
    event.preventDefault();
    const text = draft.trim();
    if (text === '') return;
    const next: ChatMessage = { id: `r-${Date.now()}`, from: 'me', text, time: 'Now' };
    setReplies({ ...replies, [conversation.id]: [...(replies[conversation.id] ?? []), next] });
    setDraft('');
  };

  return (
    <div class="card resizable db-inbox" data-resizable="" data-min="25" data-max="50" style={{ '--pane': '34%' }}>
      <div class="resizable-pane" id="inbox-conversations">
        <InboxList conversations={conversations} selected={conversation.id} read={read} onSelect={open} />
      </div>
      <div class="resizable-handle" role="separator" aria-controls="inbox-conversations" aria-label="Resize the conversation list" />
      <section class="resizable-pane db-thread" aria-labelledby="thread-title">
        <div class="card-header">
          <div class="person">
            <Avatar name={conversation.name} size="sm" online={conversation.online} />
            <span class="min-w-0">
              <h2 class="person-name block" id="thread-title">
                {conversation.name}
              </h2>
              <span class="person-meta block">{conversation.online ? 'Online' : 'Away'} · {conversation.company}</span>
            </span>
          </div>
        </div>
        <div ref={log} class="card-body db-log" role="log" aria-label={`Messages with ${conversation.name}`} tabIndex={0}>
          <ChatMessages messages={messages} initials={conversation.initials} />
        </div>
        <form class="composer" data-composer="" onSubmit={send}>
          <label class="sr-only" for="reply">
            Reply to {conversation.name}
          </label>
          <textarea id="reply" class="composer-input" rows={1} placeholder="Write a reply" value={draft} onInput={(event) => setDraft(event.currentTarget.value)} />
          <div class="composer-toolbar">
            <span class="composer-hint hidden md:inline">Enter sends, Shift + Enter breaks the line</span>
            <div class="composer-actions">
              <button class="btn btn-primary btn-icon" type="submit" aria-label="Send reply">
                <Icon name="send" />
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
});
