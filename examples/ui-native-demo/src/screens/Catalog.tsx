import { useState } from 'react';
import { View } from 'react-native';
import { Alert, Badge, Card, Skeleton, Tabs, Text, makeStyles } from '@tupik/ui-native';
import type { Product } from '../api/schema';
import { money } from '../format';
import { Screen } from './Screen';

export type ProductsState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; products: readonly Product[] };

const FILTERS = [
  { value: 'todos', label: 'Todos' },
  { value: 'paes', label: 'Pães' },
  { value: 'doces', label: 'Doces' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const useStyles = makeStyles(({ space }) => ({
  list: { gap: space[3] },
}));

interface CatalogProps {
  state: ProductsState;
  onReload: () => void;
  onOpen: (product: Product) => void;
}

export function Catalog({ state, onReload, onOpen }: CatalogProps) {
  const styles = useStyles();
  const [filter, setFilter] = useState<Filter>('todos');
  return (
    <Screen>
      <Text variant="display">Encomendas</Text>
      <Tabs label="Tipo de produto" items={FILTERS} value={filter} onChange={setFilter} variant="segmented">
        {state.status === 'loading' ? (
          <View aria-busy aria-label="Carregando os produtos" accessible style={styles.list}>
            {[0, 1, 2].map((key) => (
              <Card key={key}>
                <Skeleton lines={2} />
              </Card>
            ))}
          </View>
        ) : state.status === 'failed' ? (
          <Alert
            tone="danger"
            live="assertive"
            title="Os produtos não carregaram."
            action={{ label: 'Tentar de novo', onPress: onReload }}
          >
            Confira a conexão com a internet.
          </Alert>
        ) : (
          <ProductList products={state.products.filter((product) => filter === 'todos' || product.category === filter)} onOpen={onOpen} />
        )}
      </Tabs>
    </Screen>
  );
}

function ProductList({ products, onOpen }: { products: readonly Product[]; onOpen: (product: Product) => void }) {
  const styles = useStyles();
  if (products.length === 0) return <Text tone="muted">Nenhum produto deste tipo hoje.</Text>;
  return (
    <View style={styles.list}>
      {products.map((product) => {
        const price = money(product.priceCents);
        return (
          <Card
            key={product.id}
            title={product.name}
            description={price}
            trailing={product.available ? null : <Badge label="Em falta" tone="warning" />}
            accessibilityLabel={`${product.name}, ${price}${product.available ? '' : ', em falta'}`}
            onPress={() => onOpen(product)}
          />
        );
      })}
    </View>
  );
}
