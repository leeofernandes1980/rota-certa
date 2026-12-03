import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { BusActions } from '@/components/bus-actions';
import { Button } from '@/components/button';
import { CorridorNotice } from '@/components/corridor-notice';
import { CostChart } from '@/components/cost-chart';
import { DeparturePicker, type Partida } from '@/components/departure-picker';
import { EmptyState } from '@/components/empty-state';
import { EndpointRow } from '@/components/endpoint-row';
import { Icon, type IconName } from '@/components/icon';
import { ModeCard } from '@/components/mode-card';
import { MonthlySummary } from '@/components/monthly-summary';
import { PreferenceSlider } from '@/components/preference-slider';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentMinute } from '@/hooks/use-current-minute';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { calcularOpcoes, classificarOpcoes } from '@/lib/comparador';
import { corredoresPorId } from '@/lib/corredores';
import {
  buildRegisterTripParams,
  parseComparisonParams,
  type ComparisonParams,
  type ComparisonRoute,
} from '@/lib/route-endpoints';
import { formatarDistancia } from '@/lib/routing';
import { formatTimeHHMM, type SettingsPatch } from '@/lib/settings';
import {
  cidadeDaViagem,
  sentidoCongestionado,
  SITUACAO_LABELS,
  situacaoDoPico,
} from '@/lib/transito';

export default function CompararScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Partial<ComparisonParams>>();
  const rota = useMemo(
    () =>
      parseComparisonParams({
        origemNome: params.origemNome,
        destinoNome: params.destinoNome,
        distancia: params.distancia,
        duracao: params.duracao,
        origem: params.origem,
        destino: params.destino,
        corredores: params.corredores,
      }),
    [
      params.origemNome,
      params.destinoNome,
      params.distancia,
      params.duracao,
      params.origem,
      params.destino,
      params.corredores,
    ]
  );

  if (!rota) {
    return (
      <Screen>
        <ThemedText type="subtitle">Comparar</ThemedText>
        <EmptyState
          icon="compare"
          title="Escolha uma rota para comparar"
          description="Na aba Início, escolha a origem e o destino em “Traçar rota” e toque em “Ver rota”. Depois, na tela da rota, toque em “Comparar opções”.">
          <Button title="Ir para o Início" icon="route" onPress={() => router.navigate('/')} />
        </EmptyState>
      </Screen>
    );
  }

  return <ComparisonView rota={rota} />;
}

function ComparisonView({ rota }: { rota: ComparisonRoute }) {
  const router = useRouter();
  const { settings, updateSettings } = useSettings();
  const currentMinute = useCurrentMinute();
  const [partida, setPartida] = useState<Partida>({ tipo: 'agora' });
  // Valor enquanto o usuário arrasta o controle; ao soltar, vai para os ajustes salvos.
  const [draggingPreference, setDraggingPreference] = useState<number | null>(null);

  const partidaMinutos = partida.tipo === 'agora' ? currentMinute : partida.minutos;
  const preferencia = draggingPreference ?? settings.comparison.preference;
  const opcoes = calcularOpcoes({
    distanciaMetros: rota.distanciaMetros,
    duracaoBaseSegundos: rota.duracaoSegundos,
    partidaMinutos,
    ajustes: settings,
    trajeto: rota.trajeto,
  });
  const classificadas = classificarOpcoes(opcoes, preferencia);
  const situacao = situacaoDoPico(partidaMinutos, rota.trajeto, settings.traffic);
  const cidade = cidadeDaViagem(rota.trajeto);
  const corredores = corredoresPorId(rota.corredores, cidade);
  const partidaTexto =
    partida.tipo === 'agora'
      ? `Partida agora (${formatTimeHHMM(currentMinute)})`
      : `Partida às ${formatTimeHHMM(partidaMinutos)}`;

  function save(patch: SettingsPatch) {
    updateSettings(patch).catch(() => {
      Alert.alert('Não foi possível salvar', 'Tente de novo.');
    });
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Comparar</ThemedText>

      <ThemedView type="backgroundElement" style={styles.header}>
        <EndpointRow ponto="origem" nome={rota.origemNome} numberOfLines={2} />
        <EndpointRow ponto="destino" nome={rota.destinoNome} numberOfLines={2} />
        <View style={styles.facts}>
          <Fact icon="route" text={formatarDistancia(rota.distanciaMetros)} />
          <Fact icon="clock" text={partidaTexto} />
          <Fact icon="car" text={SITUACAO_LABELS[situacao]} />
        </View>
      </ThemedView>

      <CorridorNotice
        corredores={corredores}
        situacao={situacao}
        sentidoCongestionado={sentidoCongestionado(partidaMinutos, cidade, settings.traffic)}
      />

      <SectionCard title="Partida">
        <DeparturePicker value={partida} onChange={setPartida} currentMinute={currentMinute} />
      </SectionCard>

      <SectionCard title="O que pesa mais para você?">
        <PreferenceSlider
          value={preferencia}
          onChange={setDraggingPreference}
          onCommit={(value) => {
            save({ comparison: { preference: value } });
            setDraggingPreference(null);
          }}
        />
      </SectionCard>

      <View style={styles.options}>
        <ThemedText type="smallBold" accessibilityRole="header" style={styles.sectionTitle}>
          Opções, da mais equilibrada para a menos
        </ThemedText>
        {classificadas.map((opcao) => (
          <ModeCard key={opcao.modo} opcao={opcao}>
            {opcao.modo === 'onibus' ? (
              <BusActions trajeto={rota.trajeto} app={cidade?.appDeOnibus ?? null} />
            ) : null}
          </ModeCard>
        ))}
      </View>

      <SectionCard title="Custo por viagem">
        <CostChart opcoes={opcoes} />
      </SectionCard>

      <MonthlySummary
        opcoes={opcoes}
        idaEVolta={settings.comparison.roundTrip}
        diasPorMes={settings.comparison.daysPerMonth}
        onChangeIdaEVolta={(roundTrip) => save({ comparison: { roundTrip } })}
        onChangeDiasPorMes={(daysPerMonth) => save({ comparison: { daysPerMonth } })}
      />

      <Button
        title="Registrar esta viagem"
        icon="receipt"
        onPress={() =>
          router.push({
            pathname: '/viagem/nova',
            params: buildRegisterTripParams(rota, partidaMinutos),
          })
        }
      />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
        Estimativas a partir da rota de carro e dos seus Ajustes, sem trânsito em tempo real.
      </ThemedText>
    </Screen>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  const theme = useTheme();

  return (
    <View style={styles.fact}>
      <Icon name={icon} color={theme.textSecondary} size={14} />
      <LabelText type="small" themeColor="textSecondary">
        {text}
      </LabelText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
    paddingTop: Spacing.one,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  options: {
    gap: Spacing.three,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
  },
  footer: {
    textAlign: 'center',
  },
});
