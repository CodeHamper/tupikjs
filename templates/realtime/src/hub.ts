export interface ChatEvent {
  id: number;
  from: string;
  text: string;
}

type Listener = (event: ChatEvent) => void;

/** Recent events kept for `Last-Event-ID` resumes. */
const BACKLOG = 100;

/** In-process pub/sub. With several instances, put Redis, a queue or a Durable Object behind the same interface. */
export function createHub() {
  const backlog: ChatEvent[] = [];
  const subscribers = new Map<Listener, () => void>();
  let lastId = 0;

  return {
    publish(from: string, text: string): ChatEvent {
      lastId += 1;
      const event = { id: lastId, from, text };
      backlog.push(event);
      if (backlog.length > BACKLOG) backlog.shift();
      for (const listener of subscribers.keys()) listener(event);
      return event;
    },
    /** Events after `id` still in the backlog. */
    since(id: number): ChatEvent[] {
      return backlog.filter((event) => event.id > id);
    },
    /** `close` ends the connection when the hub shuts down; returns the unsubscribe function. */
    subscribe(listener: Listener, close: () => void): () => void {
      subscribers.set(listener, close);
      return () => subscribers.delete(listener);
    },
    /** Closes every connection (a deploy or restart); clients reconnect on their own. */
    disconnectAll(): void {
      for (const close of [...subscribers.values()]) close();
      subscribers.clear();
    },
  };
}

export type Hub = ReturnType<typeof createHub>;
