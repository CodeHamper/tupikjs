import { useRef, useState } from 'react';
import { Badge, Button, Card, ProgressBar, Screen, Sheet, Tabs, Text, useToast } from '@tupik/ui-native';
import type { ViewRef } from '@tupik/ui-native';
import type { Product } from '../api/schema';
import { money } from '../format';

const SECTIONS = [
  { value: 'sobre', label: 'Sobre' },
  { value: 'ingredientes', label: 'Ingredientes' },
] as const;

export function ProductDetail({ product, onOrder }: { product: Product; onOrder: () => void }) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]['value']>('sobre');
  const [policyOpen, setPolicyOpen] = useState(false);
  const policyButton = useRef<ViewRef>(null);
  const toast = useToast();
  return (
    <Screen>
      <Text variant="display">{product.name}</Text>
      <Badge label={product.available ? 'Disponível' : 'Em falta'} tone={product.available ? 'success' : 'warning'} icon={product.available ? 'check' : 'clock'} />
      <Tabs label="Detalhes do produto" items={SECTIONS} value={section} onChange={setSection}>
        <Text>{section === 'sobre' ? product.description : product.ingredients}</Text>
      </Tabs>
      <Card title={money(product.priceCents)} description="Entrega de segunda a sexta, sem custo no centro.">
        <ProgressBar
          label="Fornada de amanhã"
          value={product.ordered}
          max={product.batch}
          valueText={`${product.ordered} de ${product.batch} reservados`}
        />
        {product.available ? (
          <Button label="Encomendar" icon="shopping-cart" variant="primary" onPress={onOrder} />
        ) : (
          <Button
            label="Avisar quando voltar"
            icon="bell"
            variant="primary"
            onPress={() => toast.show({ title: 'Aviso criado', description: `Vamos escrever quando ${product.name} voltar.` })}
          />
        )}
        <Button ref={policyButton} label="Como funciona a entrega" icon="truck" variant="ghost" onPress={() => setPolicyOpen(true)} />
      </Card>
      <Sheet
        open={policyOpen}
        onClose={() => setPolicyOpen(false)}
        title="Como funciona a entrega"
        returnFocusRef={policyButton}
        footer={<Button label="Entendi" variant="primary" onPress={() => setPolicyOpen(false)} />}
      >
        <Text>O pedido sai da padaria às sete da manhã do dia escolhido e chega até as dez.</Text>
        <Text>Dá para mudar o dia até as seis da tarde da véspera, pelo e-mail da confirmação.</Text>
      </Sheet>
    </Screen>
  );
}
