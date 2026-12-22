import { useState } from 'react';
import { View } from 'react-native';
import { Alert, Button, DateField, Input, Text, makeStyles, useToast } from '@tupik/ui-native';
import { api } from '../api/client';
import { NewOrder } from '../api/schema';
import type { Product } from '../api/schema';
import { longDate, tomorrow } from '../format';
import { validate } from '../validate';
import type { FieldErrors } from '../validate';
import { Screen } from './Screen';

const useStyles = makeStyles(({ space }) => ({
  fields: { gap: space[4] },
}));

export function OrderForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const styles = useStyles();
  const toast = useToast();
  const [customer, setCustomer] = useState('');
  const [email, setEmail] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [delivery, setDelivery] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string>();

  async function submit() {
    setFailure(undefined);
    const checked = await validate(NewOrder, {
      productId: product.id,
      customer,
      email: email.trim(),
      quantity,
      delivery: delivery ?? '',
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
    <Screen>
      <Text variant="display">Encomendar</Text>
      <Text tone="muted">{product.name}</Text>
      {failure === undefined ? null : <Alert tone="danger" live="assertive" title={failure} />}
      <View style={styles.fields}>
        <Input
          label="Quem vai receber"
          value={customer}
          onChangeText={setCustomer}
          error={errors.customer}
          autoComplete="name"
          textContentType="name"
          required
        />
        <Input
          label="E-mail"
          hint="A confirmação vai para este endereço."
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          required
        />
        <Input
          label="Quantidade"
          value={quantity}
          onChangeText={setQuantity}
          error={errors.quantity}
          keyboardType="number-pad"
          required
        />
        <DateField
          label="Dia da entrega"
          hint="De segunda a sexta."
          value={delivery}
          onChange={setDelivery}
          error={errors.delivery}
          min={tomorrow()}
          disabledDays={[0, 6]}
          required
        />
      </View>
      <Button label="Enviar pedido" variant="primary" size="lg" loading={sending} onPress={() => void submit()} />
    </Screen>
  );
}
