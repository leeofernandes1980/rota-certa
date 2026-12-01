import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NumberField } from '@/components/number-field';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import {
  ENGINE_LABELS,
  ENGINE_TYPES,
  getNumericSetting,
  isElectric,
  numericPatch,
  validateField,
  type EngineType,
  type NumericKey,
  type SettingsGroup,
} from '@/lib/settings';

const ENGINE_OPTIONS = ENGINE_TYPES.map((value) => ({ value, label: ENGINE_LABELS[value] }));

const RIDE_APP_SECTIONS = [
  { group: 'rideCar', title: 'App de corrida (carro)' },
  { group: 'rideMoto', title: 'Moto por app' },
] as const;

export default function AjustesScreen() {
  const theme = useTheme();
  const { settings, updateSettings, resetSettings, loading } = useSettings();
  // Muda após "Restaurar padrões" para recriar os campos e descartar rascunhos e erros.
  const [formVersion, setFormVersion] = useState(0);

  if (loading) {
    return (
      <Screen contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando ajustes" />
      </Screen>
    );
  }

  async function save<G extends SettingsGroup>(group: G, key: NumericKey<G>, value: number) {
    const error = validateField(group, key, value);
    if (error) return error;
    try {
      await updateSettings(numericPatch(group, key, value));
      return null;
    } catch {
      return 'Não foi possível salvar. Tente novamente.';
    }
  }

  /** Liga um NumberField a um campo dos ajustes. */
  function bind<G extends SettingsGroup>(group: G, key: NumericKey<G>) {
    return {
      value: getNumericSetting(settings, group, key),
      onCommit: (value: number) => save(group, key, value),
    };
  }

  function changeEngine(engine: EngineType) {
    updateSettings({ car: { engine } }).catch(() => {
      Alert.alert('Não foi possível salvar', 'Tente escolher o tipo de motor novamente.');
    });
  }

  function confirmReset() {
    Alert.alert('Restaurar padrões?', 'Todos os ajustes voltarão aos valores padrão.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Restaurar',
        style: 'destructive',
        onPress: () => {
          setFormVersion((version) => version + 1);
          resetSettings().catch(() => {
            Alert.alert('Não foi possível restaurar', 'Tente novamente.');
          });
        },
      },
    ]);
  }

  const electric = isElectric(settings.car.engine);
  const consumptionKey = electric ? 'electricConsumption' : 'fuelConsumption';
  const priceKey = electric ? 'electricityPrice' : 'fuelPrice';

  return (
    <Screen>
      <View style={styles.header}>
        <ThemedText type="subtitle">Ajustes</ThemedText>
        <ThemedText themeColor="textSecondary">
          Esses valores são usados para calcular o custo de cada forma de ir.
        </ThemedText>
      </View>

      <View key={formVersion} style={styles.sections}>
        <SectionCard title="Carro próprio">
          <View style={styles.group}>
            <ThemedText type="small">Tipo de motor</ThemedText>
            <SegmentedControl
              accessibilityLabel="Tipo de motor"
              options={ENGINE_OPTIONS}
              value={settings.car.engine}
              onChange={changeEngine}
            />
          </View>
          <NumberField
            key={consumptionKey}
            label="Consumo na cidade"
            suffix={electric ? 'km/kWh' : 'km/l'}
            {...bind('car', consumptionKey)}
          />
          <NumberField
            key={priceKey}
            label={electric ? 'Tarifa de energia' : 'Preço do combustível'}
            prefix="R$"
            suffix={electric ? '/kWh' : '/l'}
            decimals={2}
            {...bind('car', priceKey)}
          />
          <NumberField
            label="Estacionamento médio por viagem"
            prefix="R$"
            decimals={2}
            {...bind('car', 'parkingPerTrip')}
          />
        </SectionCard>

        <SectionCard title="Ônibus">
          <NumberField label="Tarifa" prefix="R$" decimals={2} {...bind('bus', 'fare')} />
          <NumberField
            label="Espera média no ponto"
            suffix="min"
            decimals={0}
            {...bind('bus', 'waitMinutes')}
          />
        </SectionCard>

        {RIDE_APP_SECTIONS.map(({ group, title }) => (
          <SectionCard key={group} title={title} description="Estimativa">
            <NumberField label="Bandeirada" prefix="R$" decimals={2} {...bind(group, 'baseFare')} />
            <NumberField
              label="Preço por km"
              prefix="R$"
              suffix="/km"
              decimals={2}
              {...bind(group, 'perKm')}
            />
            <NumberField
              label="Preço por minuto"
              prefix="R$"
              suffix="/min"
              decimals={2}
              {...bind(group, 'perMinute')}
            />
            <NumberField
              label="Corrida mínima"
              prefix="R$"
              decimals={2}
              {...bind(group, 'minimumFare')}
            />
          </SectionCard>
        ))}
      </View>

      <Button title="Restaurar padrões" variant="outline" onPress={confirmReset} />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
        Os valores de app de corrida são estimativas; ajuste conforme sua cidade.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
  header: {
    gap: Spacing.two,
  },
  sections: {
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.one,
  },
  footer: {
    textAlign: 'center',
  },
});
