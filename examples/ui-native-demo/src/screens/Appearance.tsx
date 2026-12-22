import { useState } from 'react';
import { View } from 'react-native';
import { Avatar, Button, Card, Divider, Icon, ListItem, Loading, Screen, Switch, Tabs, Text, brands, makeStyles, useToast } from '@tupik/ui-native';
import type { Brand, IconName, SchemePreference } from '@tupik/ui-native';

const SCHEMES = [
  { value: 'auto', label: 'Auto', icon: 'smartphone' },
  { value: 'light', label: 'Claro', icon: 'sun' },
  { value: 'dark', label: 'Escuro', icon: 'moon' },
] as const;

const SAMPLE: readonly IconName[] = ['shopping-cart', 'truck', 'calendar', 'gift', 'heart', 'bell', 'mail', 'phone', 'map-pin', 'star', 'camera', 'lock'];

const useStyles = makeStyles(({ space }) => ({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[5] },
}));

export interface AppearanceProps {
  scheme: SchemePreference;
  brand: Brand;
  onScheme: (scheme: SchemePreference) => void;
  onBrand: (brand: Brand) => void;
}

export function Appearance({ scheme, brand, onScheme, onBrand }: AppearanceProps) {
  const styles = useStyles();
  const toast = useToast();
  const [orderNews, setOrderNews] = useState(true);
  const [batchNews, setBatchNews] = useState(false);
  return (
    <Screen>
      <Text variant="display">Aparência</Text>
      <Card title="Tema">
        <Tabs label="Tema" items={SCHEMES} value={scheme} onChange={onScheme} variant="segmented" />
      </Card>
      <Card title="Marca" description="Só a cor principal muda.">
        <View style={styles.wrap}>
          {brands.map((name) => (
            <Button key={name} label={name} variant={name === brand ? 'primary' : 'outline'} size="sm" onPress={() => onBrand(name)} />
          ))}
        </View>
      </Card>
      <Card title="Avisos">
        <Switch label="Mudanças no pedido" description="Quando sai da padaria e quando chega." value={orderNews} onChange={setOrderNews} />
        <Divider />
        <Switch label="Fornada nova" value={batchNews} onChange={setBatchNews} />
      </Card>
      <Card title="Conta">
        <ListItem
          title="Ana Lima"
          description="ana@exemplo.com"
          leading={<Avatar name="Ana Lima" decorative />}
          onPress={() => toast.show({ title: 'A conta é só um exemplo', tone: 'info' })}
        />
        <ListItem icon="globe" title="Idioma" value="Português" />
      </Card>
      <Card title="Amostra">
        <View style={styles.icons}>
          {SAMPLE.map((name) => (
            <Icon key={name} name={name} size="lg" tone="muted" />
          ))}
        </View>
        <Loading label="Carregando os pedidos…" inline />
        <View style={styles.wrap}>
          <Button label="Salvar" variant="secondary" icon="check" />
          <Button label="Apagar" variant="danger" icon="trash" />
          <Button label="Enviando" loading />
          <Button label="Bloqueado" disabled />
        </View>
      </Card>
    </Screen>
  );
}
