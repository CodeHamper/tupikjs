import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { openEventStream, pauseInBackground } from '@tupik/mobile';
import { Badge, Button, Card, EmptyState, Input, Loading, Screen, Text, useToast } from '@tupik/ui-native';
import type { Note } from '../api/schema';
import { API_URL } from '../config';
import { api, session, signOut } from '../session';

type State = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; notes: readonly Note[] };

export function Notes({ onOpen }: { onOpen: (id: string) => void }) {
  const toast = useToast();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [live, setLive] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const running = useRef<AbortController>(undefined);

  /** A new read cancels the one before, so an old answer never covers a newer list. */
  const load = useCallback(async () => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    const result = await api.get('/notes', { signal: controller.signal });
    if (controller.signal.aborted) return;
    // A list already on the screen stays there when a new read fails.
    setState((current) => (result.ok ? { status: 'ready', notes: result.data } : current.status === 'ready' ? current : { status: 'failed' }));
  }, []);

  useEffect(() => {
    void load();
    const stream = openEventStream(`${API_URL}/events`, {
      fetch: session.fetch,
      // The API sends a comment every 25 s. Two missed ones mean that the connection died, as after a change of network.
      idleTimeoutMs: 60_000,
      onEvent: () => void load(),
      onStatus: (status) => {
        setLive(status === 'open');
        // What happened while the connection was down did not arrive as an event.
        if (status === 'open') void load();
      },
    });
    const stopWatching = pauseInBackground(AppState, stream);
    return () => {
      stopWatching();
      stream.close();
      running.current?.abort();
    };
  }, [load]);

  async function add() {
    setSending(true);
    const result = await api.post('/notes', { body: { text } });
    setSending(false);
    if (!result.ok) return void toast.show({ title: 'The note was not saved. Try again.', tone: 'danger' });
    setText('');
    void load();
  }

  return (
    <Screen safeTop onRefresh={() => void load()}>
      <Text variant="display">Notes</Text>
      <Badge label={live ? 'Live' : 'Reconnecting'} tone={live ? 'success' : 'neutral'} />
      <Input label="New note" value={text} onChangeText={setText} maxLength={500} multiline />
      <Button label="Save" variant="primary" icon="plus" loading={sending} disabled={text.trim() === ''} onPress={() => void add()} />
      {state.status === 'loading' ? <Loading label="Loading the notes" /> : null}
      {state.status === 'failed' ? (
        <EmptyState tone="danger" icon="wifi" title="The notes did not load." action={{ label: 'Try again', onPress: () => void load(), icon: 'refresh' }} />
      ) : null}
      {state.status === 'ready' && state.notes.length === 0 ? <EmptyState icon="file" title="No notes yet." /> : null}
      {state.status === 'ready'
        ? state.notes.map((note) => <Card key={note.id} title={note.text} accessibilityLabel={note.text} onPress={() => onOpen(note.id)} />)
        : null}
      <Button label="Sign out" variant="ghost" onPress={() => void signOut().catch(() => toast.show({ title: 'Signed out, but the phone kept a copy of the session.', tone: 'warning' }))} />
    </Screen>
  );
}
