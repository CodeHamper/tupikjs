import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, CommandPalette, ThemeProvider, ToastProvider, makeStyles, ptBRMessages, useTheme } from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';
import type { Brand, CommandItem, SchemePreference, ViewRef } from '@tupik/ui-native';
import { api } from './api/client';
import type { Product } from './api/schema';
import { money } from './format';
import { Appearance } from './screens/Appearance';
import type { AppearanceProps } from './screens/Appearance';
import { Catalog } from './screens/Catalog';
import type { ProductsState } from './screens/Catalog';
import { OrderForm } from './screens/OrderForm';
import { ProductDetail } from './screens/ProductDetail';

/** Four screens in a stack. A product would use a router: this keeps the demo about the components. */
type Route = { name: 'catalog' } | { name: 'product'; product: Product } | { name: 'order'; product: Product } | { name: 'appearance' };

export function App() {
  return (
    <SafeAreaProvider>
      <Themed />
    </SafeAreaProvider>
  );
}

function Themed() {
  const insets = useSafeAreaInsets();
  const [scheme, setScheme] = useState<SchemePreference>('auto');
  const [brand, setBrand] = useState<Brand>('signal');
  return (
    <ThemeProvider scheme={scheme} brand={brand} insets={insets} icons={svgIcons} locale="pt-BR" messages={ptBRMessages}>
      <ToastProvider>
        <Shell scheme={scheme} brand={brand} onScheme={setScheme} onBrand={setBrand} />
      </ToastProvider>
    </ThemeProvider>
  );
}

const useStyles = makeStyles(({ colors, space, insets }) => ({
  app: { flex: 1, backgroundColor: colors.canvas },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: insets.top + space[2],
    paddingBottom: space[2],
    paddingLeft: insets.left + space[2],
    paddingRight: insets.right + space[2],
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
}));

function Shell(appearance: AppearanceProps) {
  const styles = useStyles();
  const theme = useTheme();
  const [stack, setStack] = useState<readonly Route[]>([{ name: 'catalog' }]);
  const [state, setState] = useState<ProductsState>({ status: 'loading' });
  const [searching, setSearching] = useState(false);
  const searchButton = useRef<ViewRef>(null);
  const route = stack[stack.length - 1] ?? { name: 'catalog' };

  const push = (next: Route) => setStack((current) => [...current, next]);
  const pop = useCallback(() => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current)), []);
  const home = () => setStack([{ name: 'catalog' }]);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const result = await api.get('/products');
    setState(result.ok ? { status: 'ready', products: result.data } : { status: 'failed' });
  }, []);
  useEffect(() => void load(), [load]);

  const canGoBack = stack.length > 1;
  useEffect(() => {
    if (!canGoBack) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      pop();
      return true;
    });
    return () => subscription.remove();
  }, [canGoBack, pop]);

  const products = state.status === 'ready' ? state.products : [];
  const commands = useMemo<CommandItem[]>(
    () => [
      { value: 'catalog', label: 'Encomendas', icon: 'home', group: 'Telas', keywords: 'início catálogo' },
      { value: 'appearance', label: 'Aparência', icon: 'palette', group: 'Telas', keywords: 'tema escuro claro marca cor' },
      ...products.map((product) => ({
        value: product.id,
        label: product.name,
        description: money(product.priceCents),
        icon: 'package' as const,
        group: 'Produtos',
        keywords: product.ingredients,
      })),
    ],
    [products],
  );

  function run(value: string) {
    const product = products.find((entry) => entry.id === value);
    if (product !== undefined) push({ name: 'product', product });
    else if (value === 'appearance') push({ name: 'appearance' });
    else home();
  }

  return (
    <View style={styles.app}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.header}>
        {canGoBack ? (
          <Button label="Voltar" icon="arrow-left" variant="ghost" onPress={pop} />
        ) : (
          <Button label="Aparência" icon="palette" variant="ghost" onPress={() => push({ name: 'appearance' })} />
        )}
        <Button ref={searchButton} label="Buscar" icon="search" variant="ghost" onPress={() => setSearching(true)} />
      </View>
      {route.name === 'catalog' ? <Catalog state={state} onReload={() => void load()} onOpen={(product) => push({ name: 'product', product })} /> : null}
      {route.name === 'product' ? <ProductDetail product={route.product} onOrder={() => push({ name: 'order', product: route.product })} /> : null}
      {route.name === 'order' ? <OrderForm product={route.product} onDone={home} /> : null}
      {route.name === 'appearance' ? <Appearance {...appearance} /> : null}
      <CommandPalette
        open={searching}
        onClose={() => setSearching(false)}
        title="Buscar"
        searchLabel="Tela ou produto"
        items={commands}
        {...(state.status === 'loading' ? { loadingText: 'Carregando os produtos…' } : {})}
        onSelect={run}
        returnFocusRef={searchButton}
      />
    </View>
  );
}
