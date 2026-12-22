import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Card, EmptyState, Screen, Skeleton, Tabs, Text, makeStyles } from '@tupik/ui-native';
import type { Product } from '../api/schema';
import { money } from '../format';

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
    <Screen onRefresh={onReload}>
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
          <EmptyState
            tone="danger"
            icon="wifi"
            title="Os produtos não carregaram."
            description="Confira a conexão com a internet."
            action={{ label: 'Tentar de novo', onPress: onReload, icon: 'refresh' }}
          />
        ) : (
          <ProductList products={state.products.filter((product) => filter === 'todos' || product.category === filter)} onOpen={onOpen} />
        )}
      </Tabs>
    </Screen>
  );
}

function ProductList({ products, onOpen }: { products: readonly Product[]; onOpen: (product: Product) => void }) {
  const styles = useStyles();
  if (products.length === 0) {
    return <EmptyState icon="package" title="Nenhum produto deste tipo hoje." description="A próxima fornada sai às cinco da manhã." />;
  }
  return (
    <View style={styles.list}>
      {products.map((product) => {
        const price = money(product.priceCents);
        return (
          <Card
            key={product.id}
            title={product.name}
            description={price}
            trailing={product.available ? null : <Badge label="Em falta" tone="warning" icon="clock" />}
            accessibilityLabel={`${product.name}, ${price}${product.available ? '' : ', em falta'}`}
            onPress={() => onOpen(product)}
          />
        );
      })}
    </View>
  );
}
