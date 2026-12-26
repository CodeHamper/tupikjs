import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { BackHandler, Linking } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Loading, Screen, ThemeProvider, ToastProvider, useTheme } from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';
import { links } from './links';
import { NoteDetail } from './screens/NoteDetail';
import { Notes } from './screens/Notes';
import { SignIn } from './screens/SignIn';
import { session } from './session';
import { updates } from './updates';

export function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  return (
    <ThemeProvider scheme="auto" brand="signal" insets={useSafeAreaInsets()} icons={svgIcons}>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </ThemeProvider>
  );
}

/** Two screens and a sign-in, without a router. Bring the router you like when the app grows. */
function Shell() {
  const theme = useTheme();
  const status = useSyncExternalStore(session.subscribe, session.getStatus);
  /** Also set by a link that arrives before the sign-in: the note opens right after it. */
  const [noteId, setNoteId] = useState<string>();
  const close = useCallback(() => setNoteId(undefined), []);

  useEffect(() => void session.restore(), []);
  // Off until src/updates.ts has a server, a verifier and an installer.
  useEffect(() => void updates.checkForUpdate(), []);
  useEffect(() => links.listen(Linking, (link) => setNoteId(link.name === 'note' ? link.params.id : undefined)), []);
  useEffect(() => {
    if (noteId === undefined) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [noteId, close]);

  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {status === 'loading' ? (
        <Screen safeTop>
          <Loading label="Opening your session" />
        </Screen>
      ) : status === 'signed-out' ? (
        <SignIn />
      ) : noteId !== undefined ? (
        <NoteDetail key={noteId} id={noteId} onBack={close} />
      ) : (
        <Notes onOpen={setNoteId} />
      )}
    </>
  );
}
