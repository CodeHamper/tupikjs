import { useState } from 'react';
import { Alert, Button, Input, Screen, Text } from '@tupik/ui-native';
import { publicApi, session, toTokens } from '../session';

/** What to tell the person. The codes come typed from the errors each route declares. */
const MESSAGES: Readonly<Record<string, string>> = {
  INVALID_CREDENTIALS: 'Wrong e-mail or password.',
  EMAIL_TAKEN: 'There is already an account with this e-mail.',
  VALIDATION_ERROR: 'Write a complete e-mail and a password of at least 10 characters.',
};

export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'/sessions' | '/accounts'>();
  const [error, setError] = useState<string>();

  async function submit(path: '/sessions' | '/accounts') {
    setBusy(path);
    setError(undefined);
    const result = await publicApi.post(path, { body: { email: email.trim(), password } });
    try {
      if (result.ok) await session.signIn(toTokens(result.data));
      else if (result.kind === 'problem') setError(MESSAGES[result.error.code ?? ''] ?? 'Something went wrong. Try again.');
      else setError('The server did not answer. Check the connection.');
    } catch {
      setError('This phone could not store the session. Unlock it and try again.');
    }
    setBusy(undefined);
  }

  return (
    <Screen
      safeTop
      footer={
        <>
          <Button label="Sign in" variant="primary" loading={busy === '/sessions'} disabled={busy !== undefined} onPress={() => void submit('/sessions')} />
          <Button label="Create an account" loading={busy === '/accounts'} disabled={busy !== undefined} onPress={() => void submit('/accounts')} />
        </>
      }
    >
      <Text variant="display">__TUPIK_BRAND__</Text>
      {error === undefined ? null : <Alert tone="danger" title={error} />}
      <Input label="E-mail" icon="mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="password" hint="At least 10 characters." />
    </Screen>
  );
}
