import { useEffect, useState } from 'react';
import { Button, EmptyState, Loading, Screen, Text } from '@tupik/ui-native';
import type { Note } from '../api/schema';
import { api } from '../session';

/** Opened from the list or by a link: the server decides whether this user may see the note. */
export function NoteDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [note, setNote] = useState<Note | 'missing' | 'failed'>();

  useEffect(() => {
    const controller = new AbortController();
    void api.get('/notes/:id', { params: { id }, signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setNote(result.ok ? result.data : result.response?.status === 404 ? 'missing' : 'failed');
    });
    return () => controller.abort();
  }, [id]);

  return (
    <Screen safeTop>
      <Button label="Back" icon="arrow-left" variant="ghost" onPress={onBack} style={{ alignSelf: 'flex-start' }} />
      {note === undefined ? (
        <Loading label="Loading the note" />
      ) : note === 'missing' ? (
        <EmptyState icon="file" title="This note does not exist." />
      ) : note === 'failed' ? (
        <EmptyState tone="danger" icon="wifi" title="The note did not load." />
      ) : (
        <>
          <Text>{note.text}</Text>
          <Text variant="small" tone="muted">
            {new Date(note.createdAt).toLocaleString()}
          </Text>
        </>
      )}
    </Screen>
  );
}
