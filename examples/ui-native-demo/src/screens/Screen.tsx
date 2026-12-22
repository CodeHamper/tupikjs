import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { makeStyles } from '@tupik/ui-native';

const useStyles = makeStyles(({ colors, space, insets }) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: space[5],
    padding: space[4],
    paddingBottom: insets.bottom + space[8],
  },
}));

export function Screen({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}
