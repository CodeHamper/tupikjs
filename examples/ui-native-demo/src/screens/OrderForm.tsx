import { useState } from 'react';
import { View } from 'react-native';
import { Alert, Button, Checkbox, DateField, Input, Screen, Select, Stepper, Text, makeStyles, useToast } from '@tupik/ui-native';
import { api } from '../api/client';
import { NewOrder, PERIODS } from '../api/schema';
import type { Product } from '../api/schema';
import { longDate, tomorrow } from '../format';
import { validate } from '../validate';
import type { FieldErrors } from '../validate';

const HOURS: Record<(typeof PERIODS)[number], { label: string; description: string; icon: 'clock' | 'sun' | 'moon' }> = {
  manha: { label: 'Manhã', description: 'Das 7h às 10h', icon: 'clock' },
  tarde: { label: 'Tarde', description: 'Das 14h às 17h', icon: 'sun' },
  noite: { label: 'Noite', description: 'Das 18h às 20h', icon: 'moon' },
};
const PERIOD_OPTIONS = PERIODS.map((value) => ({ value, ...HOURS[value] }));

const useStyles = makeStyles(({ space }) => ({
  fields: { gap: space[4] },
}));

export function OrderForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const styles = useStyles();
  const toast = useToast();
  const [customer, setCustomer] = useState('');
  const [email, setEmail] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [delivery, setDelivery] = useState<string | null>(null);
  const [period, setPeriod] = useState<(typeof PERIODS)[number] | null>(null);
  const [gift, setGift] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string>();

  /** Sets a field, and takes away its error: the next one comes with the next submit. */
  const edit = <T,>(field: string, set: (value: T) => void) => (value: T) => {
    set(value);
    setErrors(({ [field]: _fixed, ...rest }) => rest);
  };

  async function submit() {
    setFailure(undefined);
    const checked = await validate(NewOrder, {
      productId: product.id,
      customer,
      email: email.trim(),
      quantity,
      delivery: delivery ?? '',
      period: period ?? '',
      gift,
    });
    setErrors(checked.errors ?? {});
    if (checked.value === undefined) return;
    setSending(true);
    const result = await api.post('/orders', { body: checked.value });
    setSending(false);
    if (result.ok) {
      toast.show({ title: `Pedido ${result.data.number} feito`, description: `Entrega em ${longDate(result.data.delivery)}.` });
      onDone();
    } else if (result.kind === 'problem') {
      setFailure(result.error.title);
    } else {
      setFailure('O pedido não chegou à padaria. Confira a conexão e envie de novo.');
    }
  }

  return (
    <Screen
      footer={
        <Button label="Enviar pedido" icon="send" variant="primary" size="lg" loading={sending} onPress={() => void submit()} />
      }
    >
      <Text variant="display">Encomendar</Text>
      <Text tone="muted">{product.name}</Text>
      {failure === undefined ? null : <Alert tone="danger" live="assertive" title={failure} />}
      <View style={styles.fields}>
        <Input
          label="Quem vai receber"
          icon="user"
          clearable
          value={customer}
          onChangeText={edit('customer', setCustomer)}
          error={errors.customer}
          autoComplete="name"
          textContentType="name"
          required
        />
        <Input
          label="E-mail"
          icon="mail"
          hint="A confirmação vai para este endereço."
          value={email}
          onChangeText={edit('email', setEmail)}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          required
        />
        <Stepper label="Quantidade" value={quantity} onChange={edit('quantity', setQuantity)} min={1} max={50} error={errors.quantity} />
        <DateField
          label="Dia da entrega"
          hint="De segunda a sexta."
          value={delivery}
          onChange={edit('delivery', setDelivery)}
          error={errors.delivery}
          min={tomorrow()}
          disabledDays={[0, 6]}
          required
        />
        <Select label="Horário" options={PERIOD_OPTIONS} value={period} onChange={edit('period', setPeriod)} error={errors.period} required />
        <Checkbox label="Embalar para presente" description="Vai com um cartão em branco, sem custo." checked={gift} onChange={setGift} />
      </View>
    </Screen>
  );
}
