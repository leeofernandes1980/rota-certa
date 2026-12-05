import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';

import { BusActions } from '@/components/bus-actions';
import { Button } from '@/components/button';
import { ChoiceChips } from '@/components/choice-chips';
import { CorridorNotice } from '@/components/corridor-notice';
import { CostChart } from '@/components/cost-chart';
import { DeparturePicker, type Partida } from '@/components/departure-picker';
import { EmptyState } from '@/components/empty-state';
import { EndpointRow } from '@/components/endpoint-row';
import { Icon, type IconName } from '@/components/icon';
import { ModeCard } from '@/components/mode-card';
import { MonthlySummary } from '@/components/monthly-summary';
import { Notice } from '@/components/notice';
import { PreferenceSlider } from '@/components/preference-slider';
import { QuotePrompt } from '@/components/quote-prompt';
import { RideAppActions } from '@/components/ride-app-actions';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentMinute } from '@/hooks/use-current-minute';
import { useAllQuotes, useRecentQuotes } from '@/hooks/use-quotes';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import type { AppDeCorridaId } from '@/lib/apps-de-corrida';
import { fimDoMes, inicioDoMes, mesDe } from '@/lib/calendar';
import {
  calcularOpcoes,
  classificarOpcoes,
  dividirOpcoes,
  PESSOAS_OPCOES,
  type OpcaoDividida,
} from '@/lib/comparador';
import {
  cotacoesRecentes,
  ESPERA_PARADA,
  esperaCotacao,
  quoteModeDoComparador,
  rotaDaCotacao,
  viagemDaOpcao,
} from '@/lib/cotacoes';
import { centavos } from '@/lib/currency';
import { corredoresPorId } from '@/lib/corredores';
import { dicaDeHorario, fraseDaDica, partidaDaDica } from '@/lib/horarios-caros';
import { fraseDaCorrida, gastoDeAppsDoMes, percentualComCorrida } from '@/lib/orcamento';
import {
  buildRegisterTripParams,
  parseComparisonParams,
  readComparisonParams,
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
  // Lê todos os parâmetros que a Rota escreve (src/lib/route-endpoints.ts), sem lista à mão.
  // A chave em texto mantém a rota estável enquanto os parâmetros não mudam.
  const chaveDaRota = JSON.stringify(readComparisonParams(useLocalSearchParams()));
  const rota = useMemo(() => parseComparisonParams(JSON.parse(chaveDaRota)), [chaveDaRota]);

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
  const [pessoas, setPessoas] = useState(1);
  const [espera, dispatchEspera] = useReducer(esperaCotacao, ESPERA_PARADA);
  const rotaCotacao = rotaDaCotacao(rota.distanciaMetros, rota.duracaoSegundos);
  const quotes = useRecentQuotes(rotaCotacao);
  // Todas as cotações, para a dica de horário (tarifa dinâmica observada pelo usuário).
  const { quotes: todasAsCotacoes } = useAllQuotes();
  // Gasto do mês com apps, para a linha do orçamento nos cartões de app.
  const mesAtual = mesDe(new Date());
  const { trips: viagensDoMes, loading: carregandoViagens } = useTrips(
    inicioDoMes(mesAtual),
    fimDoMes(mesAtual)
  );
  const gastoDeAppsCentavos = gastoDeAppsDoMes(viagensDoMes, mesAtual).totalCentavos;

  // "Quanto deu no app?": percebe quando o usuário sai para o app de corrida e volta.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (estado) =>
      dispatchEspera({ tipo: 'estadoDoApp', estado, agora: Date.now() })
    );
    return () => subscription.remove();
  }, []);

  const opcoes = dividirOpcoes(
    calcularOpcoes({
      distanciaMetros: rota.distanciaMetros,
      duracaoBaseSegundos: rota.duracaoSegundos,
      partidaMinutos,
      ajustes: settings,
      trajeto: rota.trajeto,
    }),
    pessoas
  );
  const classificadas = classificarOpcoes(opcoes, preferencia);
  const situacao = situacaoDoPico(partidaMinutos, rota.trajeto, settings.traffic);
  const cidade = cidadeDaViagem(rota.trajeto);
  const corredores = corredoresPorId(rota.corredores, cidade);
  const partidaTexto =
    partida.tipo === 'agora'
      ? `Partida agora (${formatTimeHHMM(currentMinute)})`
      : `Partida às ${formatTimeHHMM(partidaMinutos)}`;
  // Só com dados: as duas faixas com cotações suficientes e diferença de pelo menos 10%.
  const dica = dicaDeHorario(todasAsCotacoes, partidaMinutos, new Date());

  /** "Esta corrida leva você a N% do orçamento do mês", com o custo central por pessoa. */
  function linhaDoOrcamento(opcao: OpcaoDividida): string | null {
    if (carregandoViagens || quoteModeDoComparador(opcao.modo) === null) return null;
    const percentual = percentualComCorrida(
      gastoDeAppsCentavos,
      centavos(opcao.custo),
      settings.appBudget
    );
    return percentual === null ? null : fraseDaCorrida(percentual);
  }

  function aoAbrirApp(opcao: OpcaoDividida, app: AppDeCorridaId, abertoEm: number) {
    const modo = quoteModeDoComparador(opcao.modo);
    if (!modo) return;
    dispatchEspera({
      tipo: 'abriu',
      // A estimativa guardada é a da corrida inteira, como o preço que o app mostra.
      pendente: {
        app,
        modo,
        rota: rotaCotacao,
        estimativaCentavos: centavos((opcao.total ?? opcao).custo),
        viagemS: viagemDaOpcao(opcao, opcao.modo === 'moto' ? settings.rideMoto : settings.rideCar),
        abertoEm,
      },
    });
  }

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

      {dica ? (
        <Notice
          icon="clock"
          tone="info"
          message={fraseDaDica(dica)}
          action={{
            label: `Comparar saindo às ${formatTimeHHMM(dica.saidaMinutos)}`,
            // Só muda o horário de partida desta tela; não grava viagem, cotação nem ajuste.
            onPress: () => setPartida(partidaDaDica(dica)),
          }}
        />
      ) : null}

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

      <SectionCard
        title="Dividir com"
        description="Pessoas na viagem, contando você. Ônibus e moto por app são sempre por pessoa.">
        <ChoiceChips
          options={PESSOAS_OPCOES.map((n) => ({
            value: String(n),
            label: String(n),
            accessibilityLabel: n === 1 ? '1 pessoa, só você' : `${n} pessoas`,
          }))}
          value={String(pessoas)}
          onPress={(value) => setPessoas(Number(value))}
          accessibilityLabel="Dividir a corrida com quantas pessoas"
        />
      </SectionCard>

      <View style={styles.options}>
        <ThemedText type="smallBold" accessibilityRole="header" style={styles.sectionTitle}>
          Opções, da mais equilibrada para a menos
        </ThemedText>
        {pessoas > 1 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Valores por pessoa, divididos entre {pessoas}: também no gráfico e no mês.
          </ThemedText>
        ) : null}
        {classificadas.map((opcao) => {
          const modoCotacao = quoteModeDoComparador(opcao.modo);
          const perguntar =
            espera.fase === 'perguntar' && modoCotacao !== null && espera.pendente.modo === modoCotacao
              ? espera.pendente
              : null;
          return (
            <ModeCard
              key={opcao.modo}
              opcao={opcao}
              pessoas={pessoas}
              orcamento={linhaDoOrcamento(opcao)}
              cotacoes={
                modoCotacao
                  ? cotacoesRecentes(quotes, { modo: modoCotacao, rota: rotaCotacao, agora: new Date() })
                  : []
              }>
              {opcao.modo === 'onibus' ? (
                <BusActions trajeto={rota.trajeto} app={cidade?.appDeOnibus ?? null} />
              ) : null}
              {modoCotacao ? (
                <RideAppActions
                  apps={settings.rideApps.apps}
                  rota={rota}
                  cidade={cidade?.nome ?? null}
                  onOpen={(app, abertoEm) => aoAbrirApp(opcao, app, abertoEm)}
                  onFail={() => dispatchEspera({ tipo: 'fechar' })}
                />
              ) : null}
              {perguntar ? (
                <QuotePrompt
                  key={`${perguntar.app}-${perguntar.modo}`}
                  pendente={perguntar}
                  onClose={() => dispatchEspera({ tipo: 'fechar' })}
                />
              ) : null}
            </ModeCard>
          );
        })}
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
