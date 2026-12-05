import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { MultiChoiceChips } from '@/components/choice-chips';
import { DemoDataSection } from '@/components/demo-data-section';
import { NumberField } from '@/components/number-field';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedSwitch } from '@/components/themed-switch';
import { ThemedText } from '@/components/themed-text';
import { TimeField } from '@/components/time-field';
import { MOSTRAR_DADOS_DE_DEMONSTRACAO, URL_POLITICA_PRIVACIDADE } from '@/constants/app';
import { Spacing } from '@/constants/theme';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { alternarApp, APPS, APPS_DE_CORRIDA, type AppDeCorridaId } from '@/lib/apps-de-corrida';
import { centavos } from '@/lib/currency';
import {
  ENGINE_LABELS,
  ENGINE_TYPES,
  getNumericSetting,
  isElectric,
  numericPatch,
  validateChange,
  type EngineType,
  type NumericKey,
  type PeakTimeKey,
  type SettingsGroup,
  type SettingsPatch,
} from '@/lib/settings';

const RIDE_APP_OPTIONS = APPS_DE_CORRIDA.map((value) => ({ value, label: APPS[value].nome }));

const ENGINE_OPTIONS = ENGINE_TYPES.map((value) => ({ value, label: ENGINE_LABELS[value] }));

const RIDE_APP_SECTIONS = [
  { group: 'rideCar', title: 'App de corrida (carro)' },
  { group: 'rideMoto', title: 'Moto por app' },
] as const;

const PEAK_WINDOWS = [
  { title: 'Pico da manhã', start: 'morningPeakStart', end: 'morningPeakEnd' },
  { title: 'Pico da tarde', start: 'eveningPeakStart', end: 'eveningPeakEnd' },
] as const;

export default function AjustesScreen() {
  const router = useRouter();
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

  /** Valida a alteração junto com os outros ajustes (ex.: início e fim do pico) e salva. */
  async function save(patch: SettingsPatch) {
    const error = validateChange(settings, patch);
    if (error) return error;
    try {
      await updateSettings(patch);
      return null;
    } catch {
      return 'Não foi possível salvar. Tente novamente.';
    }
  }

  /** Liga um NumberField a um campo numérico dos ajustes. */
  function bind<G extends SettingsGroup>(group: G, key: NumericKey<G>) {
    return {
      value: getNumericSetting(settings, group, key),
      onCommit: (value: number) => save(numericPatch(group, key, value)),
    };
  }

  /** Liga um TimeField a um horário de pico. */
  function bindTime(key: PeakTimeKey) {
    return {
      value: settings.traffic[key],
      onCommit: (value: string) => save({ traffic: { [key]: value } }),
    };
  }

  function changeEngine(engine: EngineType) {
    updateSettings({ car: { engine } }).catch(() => {
      Alert.alert('Não foi possível salvar', 'Tente escolher o tipo de motor novamente.');
    });
  }

  function toggleRideApp(app: AppDeCorridaId) {
    updateSettings({ rideApps: { apps: alternarApp(settings.rideApps.apps, app) } }).catch(() => {
      Alert.alert('Não foi possível salvar', 'Tente escolher o app novamente.');
    });
  }

  function toggleBudget(enabled: boolean) {
    updateSettings({ appBudget: { enabled } }).catch(() => {
      Alert.alert('Não foi possível salvar', 'Tente ligar ou desligar o orçamento novamente.');
    });
  }

  function abrirPoliticaDePrivacidade() {
    Linking.openURL(URL_POLITICA_PRIVACIDADE).catch(() => {
      Alert.alert(
        'Não foi possível abrir',
        `Acesse ${URL_POLITICA_PRIVACIDADE} no navegador para ler a política de privacidade.`
      );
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
          <NumberField
            label="Tempo para estacionar e caminhar"
            suffix="min"
            decimals={0}
            {...bind('car', 'parkingWalkMinutes')}
          />
        </SectionCard>

        <SectionCard title="Ônibus">
          <NumberField label="Tarifa" prefix="R$" decimals={2} {...bind('bus', 'fare')} />
          <NumberField
            label="Intervalo entre ônibus"
            suffix="min"
            decimals={0}
            help="De quanto em quanto tempo passa o seu ônibus? A espera no ponto é estimada em metade do intervalo."
            {...bind('bus', 'intervalMinutes')}
          />
          <NumberField
            label="Caminhada até o ponto e do ponto ao destino"
            suffix="min"
            decimals={0}
            {...bind('bus', 'walkMinutes')}
          />
        </SectionCard>

        <SectionCard
          title="Apps de corrida que você usa"
          description="Os cartões de carro e moto por app mostram um botão para conferir o preço em cada um.">
          <MultiChoiceChips
            options={RIDE_APP_OPTIONS}
            values={settings.rideApps.apps}
            onToggle={toggleRideApp}
            accessibilityLabel="Apps de corrida que você usa"
          />
        </SectionCard>

        <SectionCard
          title="Suas cotações"
          description="Os preços que você viu nos apps de corrida ajustam as estimativas.">
          <Button
            title="Minhas cotações"
            icon="receipt"
            variant="outline"
            onPress={() => router.push('/cotacoes')}
          />
          <Button
            title="Calibrar tarifas"
            icon="compare"
            variant="outline"
            onPress={() => router.push('/calibrar')}
          />
        </SectionCard>

        <SectionCard
          title="Orçamento mensal de apps"
          description="Acompanhe no Histórico quanto você gasta por mês com carro e moto por app.">
          <View style={styles.switchRow}>
            <ThemedText style={styles.switchLabel}>Usar orçamento</ThemedText>
            <ThemedSwitch
              value={settings.appBudget.enabled}
              onValueChange={toggleBudget}
              accessibilityLabel="Usar orçamento mensal de apps"
            />
          </View>
          {settings.appBudget.enabled ? (
            <NumberField
              label="Orçamento por mês"
              prefix="R$"
              decimals={2}
              help="Avisos só aqui no app: a partir de 80% e ao atingir o valor."
              value={settings.appBudget.monthlyCentavos / 100}
              onCommit={(value) => save({ appBudget: { monthlyCentavos: centavos(value) } })}
            />
          ) : null}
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
            <NumberField
              label="Espera pelo motorista"
              suffix="min"
              decimals={0}
              {...bind(group, 'waitMinutes')}
            />
          </SectionCard>
        ))}

        <SectionCard
          title="Trânsito"
          description="O tempo da rota é calculado sem trânsito e multiplicado por estes fatores.">
          <NumberField
            label="Fator no horário de pico"
            suffix="×"
            decimals={2}
            {...bind('traffic', 'peakFactor')}
          />
          <NumberField
            label="Fator no contrafluxo"
            suffix="×"
            decimals={2}
            help="No pico, para quem vai no sentido contrário ao do congestionamento."
            {...bind('traffic', 'contraflowFactor')}
          />
          <NumberField
            label="Fator fora do pico"
            suffix="×"
            decimals={2}
            {...bind('traffic', 'offPeakFactor')}
          />
          {PEAK_WINDOWS.map(({ title, start, end }) => (
            <View key={title} style={styles.group}>
              <ThemedText type="smallBold">{title}</ThemedText>
              <View style={styles.timeRow}>
                <View style={styles.timeField}>
                  <TimeField label="Início" {...bindTime(start)} />
                </View>
                <View style={styles.timeField}>
                  <TimeField label="Fim" {...bindTime(end)} />
                </View>
              </View>
            </View>
          ))}
        </SectionCard>
      </View>

      <Button title="Restaurar padrões" variant="outline" onPress={confirmReset} />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
        Os valores de app de corrida e de trânsito são estimativas; ajuste conforme sua cidade.
      </ThemedText>

      <SectionCard
        title="Sobre o app"
        description="Seus locais, viagens e cotações ficam só neste aparelho. Mapas e endereços: © colaboradores do OpenStreetMap.">
        <Button
          title="Política de privacidade"
          icon="info"
          variant="outline"
          onPress={abrirPoliticaDePrivacidade}
        />
      </SectionCard>

      {MOSTRAR_DADOS_DE_DEMONSTRACAO ? <DemoDataSection /> : null}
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
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  switchLabel: {
    flexShrink: 1,
  },
  timeRow: {
    flexDirection: 'row',
    // Com fonte grande os dois campos não cabem lado a lado: um vai para baixo do outro.
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  timeField: {
    flexGrow: 1,
    flexBasis: 140,
  },
  footer: {
    textAlign: 'center',
  },
});
