import type { ChatMessage } from '../../data/conversations.js';

/** The thread as a list: their messages with an avatar on the left, ours on the right. */
export function ChatMessages({ messages, initials }: { readonly messages: readonly ChatMessage[]; readonly initials: string }) {
  return (
    <ol class="chat">
      {messages.map((message) => {
        const mine = message.from === 'me';
        return (
          <li key={message.id} class={mine ? 'chat-message chat-message-own' : 'chat-message'}>
            {mine ? null : <span class="avatar avatar-sm" aria-hidden="true">{initials}</span>}
            <div>
              <p class="chat-bubble">{message.text}</p>
              <p class="chat-meta">
                <time>{message.time}</time>
                {mine ? ' · Sent' : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
