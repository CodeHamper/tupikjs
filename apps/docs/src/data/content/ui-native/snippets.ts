/**
 * Código do guia do `@tupik/ui-native`, por nome de arquivo. É um app só: um arquivo importa o outro, e o teste
 * `ui-native-guide.test.ts` compila todos juntos contra os tipos do pacote. Sem `.js` nos imports: é o que o Metro resolve.
 */
export const snippets = {
  'App.tsx': `import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeProvider, ToastProvider } from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';
import { InviteScreen } from './InviteScreen';

function Root() {
  return (
    <ThemeProvider scheme="auto" brand="signal" insets={useSafeAreaInsets()} icons={svgIcons}>
      <ToastProvider>
        <InviteScreen />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}`,

  'InviteScreen.tsx': `import { useState } from 'react';
import { Button, Input, Screen, Text, useToast } from '@tupik/ui-native';

export function InviteScreen() {
  const toast = useToast();
  const [email, setEmail] = useState('');

  function invite() {
    toast.show({ title: 'Invitation sent', description: email });
    setEmail('');
  }

  return (
    <Screen
      safeTop
      footer={<Button label="Invite" icon="send" variant="primary" disabled={email === ''} onPress={invite} />}
    >
      <Text variant="display">Invite your team</Text>
      <Text tone="muted">They get a link that works for seven days.</Text>
      <Input
        label="E-mail"
        icon="mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
    </Screen>
  );
}`,

  'app/_layout.tsx': `import { Stack } from 'expo-router';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeProvider, ToastProvider, useTheme } from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';

function Navigation() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.fg,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    />
  );
}

function Providers() {
  return (
    <ThemeProvider insets={useSafeAreaInsets()} icons={svgIcons}>
      <ToastProvider>
        <Navigation />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Providers />
    </SafeAreaProvider>
  );
}`,

  'OrdersScreen.tsx': `import { View } from 'react-native';
import { Badge, EmptyState, ListItem, Screen, Skeleton, Text } from '@tupik/ui-native';

interface Order {
  id: string;
  customer: string;
  total: string;
  late: boolean;
}

export type OrdersState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; orders: readonly Order[] };

interface OrdersScreenProps {
  state: OrdersState;
  reload: () => void;
  open: (id: string) => void;
}

export function OrdersScreen({ state, reload, open }: OrdersScreenProps) {
  return (
    <Screen onRefresh={reload}>
      <Text variant="display">Orders</Text>
      {state.status === 'loading' ? (
        <View aria-busy aria-label="Loading orders">
          <Skeleton lines={4} height={44} />
        </View>
      ) : null}
      {state.status === 'failed' ? (
        <EmptyState
          tone="danger"
          icon="alert-triangle"
          title="The orders did not load"
          description="Check the connection and try again."
          action={{ label: 'Try again', onPress: reload }}
        />
      ) : null}
      {state.status === 'ready' && state.orders.length === 0 ? (
        <EmptyState icon="package" title="No orders yet" description="New orders appear here." />
      ) : null}
      {state.status === 'ready' ? (
        <View>
          {state.orders.map(({ id, customer, total, late }) => (
            <ListItem
              key={id}
              icon="package"
              title={customer}
              value={total}
              trailing={late ? <Badge label="Late" tone="danger" /> : undefined}
              accessibilityLabel={late ? \`\${customer}, \${total}, late\` : \`\${customer}, \${total}\`}
              onPress={() => open(id)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}`,

  'CancelOrder.tsx': `import { useRef, useState } from 'react';
import { Button, Sheet } from '@tupik/ui-native';
import type { ViewRef } from '@tupik/ui-native';

export function CancelOrder({ cancel }: { cancel: () => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<ViewRef>(null);
  const close = () => setOpen(false);

  return (
    <>
      <Button ref={opener} label="Cancel order" icon="trash" onPress={() => setOpen(true)} />
      <Sheet
        open={open}
        onClose={close}
        presentation="dialog"
        title="Cancel this order?"
        description="The kitchen stops now, and the order cannot be restored."
        returnFocusRef={opener}
        footer={
          <>
            <Button label="Keep it" variant="ghost" onPress={close} />
            <Button
              label="Cancel order"
              variant="danger"
              onPress={() => {
                cancel();
                close();
              }}
            />
          </>
        }
      />
    </>
  );
}`,

  'order-schema.ts': `import * as s from '@tupik/schema/builders';

export const NewOrder = s.object({
  customer: s.string({
    max: 80,
    check: (value) => (value.trim().length < 3 ? 'Type the name of the customer.' : undefined),
  }),
  quantity: s.number({ int: true, min: 1, max: 50 }),
  delivery: s.string({
    max: 10,
    check: (value) => (/^\\d{4}-\\d{2}-\\d{2}$/.test(value) ? undefined : 'Choose the day of the delivery.'),
  }),
});

export type NewOrder = s.Infer<typeof NewOrder>;`,

  'validate.ts': `import type { StandardSchemaV1 } from '@tupik/core';

export type FieldErrors = Readonly<Record<string, string>>;

type Checked<Output> = { value: Output; errors?: undefined } | { value?: undefined; errors: FieldErrors };

export async function validate<Output>(
  schema: StandardSchemaV1<unknown, Output>,
  values: unknown,
): Promise<Checked<Output>> {
  const result = await schema['~standard'].validate(values);
  if (result.issues === undefined) return { value: result.value };

  const errors: Record<string, string> = {};
  for (const issue of result.issues) {
    const [first] = issue.path ?? [];
    const field = String(typeof first === 'object' ? first.key : (first ?? ''));
    errors[field] ??= issue.message; // «the first message of each field|a primeira mensagem de cada campo»
  }
  return { errors };
}`,

  'OrderForm.tsx': `import { useState } from 'react';
import { Alert, Button, DateField, Input, Screen, Stepper, Text, useToast } from '@tupik/ui-native';
import { NewOrder } from './order-schema';
import { validate } from './validate';
import type { FieldErrors } from './validate';

export function OrderForm({ send }: { send: (order: NewOrder) => Promise<void> }) {
  const toast = useToast();
  const [customer, setCustomer] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [delivery, setDelivery] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');

  async function submit() {
    const checked = await validate(NewOrder, { customer, quantity, delivery: delivery ?? '' });
    setErrors(checked.errors ?? {});
    if (checked.value === undefined) return;

    setState('sending');
    try {
      await send(checked.value);
      setState('idle');
      toast.show({ title: 'Order sent' });
    } catch {
      setState('failed');
    }
  }

  return (
    <Screen
      footer={
        <Button
          label="Send order"
          icon="send"
          variant="primary"
          loading={state === 'sending'}
          onPress={() => void submit()}
        />
      }
    >
      <Text variant="display">New order</Text>
      {state === 'failed' ? (
        <Alert tone="danger" live="assertive" title="The order was not sent.">
          Check the connection and send it again.
        </Alert>
      ) : null}
      <Input
        label="Customer"
        icon="user"
        value={customer}
        onChangeText={setCustomer}
        error={errors.customer}
        autoComplete="name"
        required
      />
      <Stepper label="Quantity" value={quantity} onChange={setQuantity} min={1} max={50} error={errors.quantity} />
      <DateField
        label="Delivery"
        hint="Monday to Friday."
        value={delivery}
        onChange={setDelivery}
        disabledDays={[0, 6]}
        error={errors.delivery}
        required
      />
    </Screen>
  );
}`,

  'Notice.tsx': `import { View } from 'react-native';
import { Text, makeStyles } from '@tupik/ui-native';

const useStyles = makeStyles(({ colors, space, radius }) => ({
  box: {
    gap: space[1],
    padding: space[4],
    borderRadius: radius.card,
    backgroundColor: colors.warningSoft,
  },
  text: { color: colors.warningFg },
}));

export function Notice({ title, text }: { title: string; text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.box}>
      <Text variant="heading" style={styles.text}>{title}</Text>
      <Text variant="small" style={styles.text}>{text}</Text>
    </View>
  );
}`,

  'Appearance.tsx': `import { Button, Card, Screen, Tabs, Text, brands } from '@tupik/ui-native';
import type { Brand, SchemePreference } from '@tupik/ui-native';

const SCHEMES = [
  { value: 'auto', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

interface AppearanceProps {
  scheme: SchemePreference;
  brand: Brand;
  onScheme: (scheme: SchemePreference) => void;
  onBrand: (brand: Brand) => void;
}

export function Appearance({ scheme, brand, onScheme, onBrand }: AppearanceProps) {
  return (
    <Screen>
      <Text variant="display">Appearance</Text>
      <Tabs label="Theme" items={SCHEMES} value={scheme} onChange={onScheme} variant="segmented" />
      <Card title="Brand">
        {brands.map((name) => (
          <Button
            key={name}
            label={name}
            variant={name === brand ? 'primary' : 'outline'}
            onPress={() => onBrand(name)}
          />
        ))}
      </Card>
    </Screen>
  );
}`,

  'BrandTheme.tsx': `import type { ReactNode } from 'react';
import { ThemeProvider } from '@tupik/ui-native';

const terracotta = {
  light: {
    primary: '#9a3412',
    primaryHover: '#7c2d12',
    primarySoft: '#fff1eb',
    primarySoftFg: '#9a3412',
    primaryBorder: '#9a341233',
    ring: '#c2410c',
  },
  dark: {
    primary: '#fb923c',
    primaryHover: '#fdba74',
    primarySoft: '#fb923c29',
    primarySoftFg: '#fdba74',
    primaryBorder: '#fb923c33',
    ring: '#fb923c',
  },
};

export function BrandTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider colors={terracotta}>{children}</ThemeProvider>;
}`,

  'PortugueseTheme.tsx': `import type { ReactNode } from 'react';
import { ThemeProvider, ptBRMessages } from '@tupik/ui-native';

export function PortugueseTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider locale="pt-BR" messages={ptBRMessages}>
      {children}
    </ThemeProvider>
  );
}`,

  'chart-colors.ts': `import { resolveColors, space } from '@tupik/ui-native/tokens';

const { primary, border } = resolveColors('dark', 'violet');

export const chart = { line: primary, grid: border, padding: space[4] };`,

  'IconSamples.tsx': `import { Button, Icon, Input, ListItem } from '@tupik/ui-native';

export function IconSamples() {
  return (
    <>
      <Icon name="calendar" size="sm" tone="muted" />
      <Icon name="lock" label="Private" />
      <Button label="New order" icon="plus" variant="primary" />
      <Button label="Search" icon="search" iconOnly variant="ghost" />
      <Input label="Phone" icon="phone" keyboardType="phone-pad" />
      <ListItem icon="bell" title="Notifications" value="On" />
    </>
  );
}`,

  'thin-icons.ts': `import { svgIcons } from '@tupik/ui-native/icons';
import type { IconRenderer } from '@tupik/ui-native';

export const thinIcons: IconRenderer = (props) => svgIcons({ ...props, strokeWidth: 1.25 });`,

  'Hint.tsx': `import { Animated } from 'react-native';
import { Text, usePresence } from '@tupik/ui-native';

export function Hint({ visible, text }: { visible: boolean; text: string }) {
  const { mounted, progress } = usePresence(visible);
  if (!mounted) return null;

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return (
    <Animated.View style={{ opacity: progress, transform: [{ translateY }] }}>
      <Text variant="small" tone="muted">{text}</Text>
    </Animated.View>
  );
}`,

  'PhotoButton.tsx': `import { Animated, Image, Pressable } from 'react-native';
import { makeStyles, usePressScale } from '@tupik/ui-native';

const useStyles = makeStyles(({ radius }) => ({
  photo: { width: 96, height: 96, borderRadius: radius.lg },
}));

export function PhotoButton({ uri, label, open }: { uri: string; label: string; open: () => void }) {
  const styles = useStyles();
  const { handlers, style } = usePressScale();
  return (
    <Pressable role="button" aria-label={label} onPress={open} {...handlers}>
      <Animated.View style={style}>
        <Image source={{ uri }} style={styles.photo} />
      </Animated.View>
    </Pressable>
  );
}`,

  'Pulse.tsx': `import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Animated } from 'react-native';
import { useTheme } from '@tupik/ui-native';

export function Pulse({ children }: { children: ReactNode }) {
  const { reduced, durationSlow } = useTheme().motion;
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) return undefined;
    const step = { duration: durationSlow, useNativeDriver: true };
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, ...step }),
        Animated.timing(opacity, { toValue: 1, ...step }),
      ]),
    );
    pulse.start();
    return () => {
      pulse.stop();
      opacity.setValue(1);
    };
  }, [reduced, durationSlow, opacity]);

  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}`,
} as const;

export type SnippetName = keyof typeof snippets;
