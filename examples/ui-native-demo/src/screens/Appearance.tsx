import { View } from 'react-native';
import { Button, Card, Loading, Tabs, Text, brands, makeStyles } from '@tupik/ui-native';
import type { Brand, SchemePreference } from '@tupik/ui-native';
import { Screen } from './Screen';

const SCHEMES = [
  { value: 'auto', label: 'Do aparelho' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const;

const useStyles = makeStyles(({ space }) => ({
  brands: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
}));

export interface AppearanceProps {
  scheme: SchemePreference;
  brand: Brand;
  onScheme: (scheme: SchemePreference) => void;
  onBrand: (brand: Brand) => void;
}

export function Appearance({ scheme, brand, onScheme, onBrand }: AppearanceProps) {
  const styles = useStyles();
  return (
    <Screen>
      <Text variant="display">Aparência</Text>
      <Card title="Tema">
        <Tabs label="Tema" items={SCHEMES} value={scheme} onChange={onScheme} variant="segmented" />
      </Card>
      <Card title="Marca" description="Só a cor principal muda.">
        <View style={styles.brands}>
          {brands.map((name) => (
            <Button key={name} label={name} variant={name === brand ? 'primary' : 'outline'} size="sm" onPress={() => onBrand(name)} />
          ))}
        </View>
      </Card>
      <Card title="Amostra">
        <Loading label="Carregando os pedidos…" inline />
        <View style={styles.brands}>
          <Button label="Salvar" variant="secondary" />
          <Button label="Apagar" variant="danger" />
          <Button label="Enviando" loading />
          <Button label="Bloqueado" disabled />
        </View>
      </Card>
    </Screen>
  );
}
