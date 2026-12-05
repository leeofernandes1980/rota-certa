import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { BarRows } from '@/components/bar-rows';
import { BudgetCard } from '@/components/budget-card';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ExpensiveHoursSection } from '@/components/expensive-hours-section';
import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { MODE_ICONS } from '@/components/mode-card';
import { MonthSelector } from '@/components/month-selector';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { SummaryTiles } from '@/components/summary-tiles';
import { ThemedText } from '@/components/themed-text';
import { TripList } from '@/components/trip-list';
import { Spacing } from '@/constants/theme';
import { useAllQuotes } from '@/hooks/use-quotes';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useTrips, useTripsRepository } from '@/hooks/use-trips';
import {
  compararMeses,
  fimDoMes,
  inicioDoMes,
  mesDe,
  nomeDoMes,
  rotuloDoMes,
  somarMeses,
  type MesRef,
} from '@/lib/calendar';
import { gerarCsvViagens, nomeArquivoCsv } from '@/lib/csv';
import { formatarCentavos } from '@/lib/currency';
import { tipoDeDia } from '@/lib/horarios-caros';
import {
  agruparPorDia,
  frasesDeInsight,
  resumirMes,
  serieMensal,
  viagensDoMes,
} from '@/lib/insights';
import { resumirOrcamento } from '@/lib/orcamento';
import { compartilharCsv, ShareUnavailableError } from '@/lib/share-file';
import { modoDoComparador, TRIP_MODE_LABELS } from '@/lib/trips';

/** Meses na série do gráfico (o selecionado e os 5 anteriores). */
const MESES_NA_SERIE = 6;

export default function HistoricoScreen() {
  const router = useRouter();
  const theme = useTheme();
  const repository = useTripsRepository();
  const [hoje, setHoje] = useState(() => new Date());
  // Atualiza "hoje" ao voltar para a aba (o app pode ficar aberto de um dia para o outro).
  useFocusEffect(useCallback(() => setHoje(new Date()), []));
  const mesAtual = mesDe(hoje);
  const [mesEscolhido, setMesEscolhido] = useState<MesRef | null>(null);
  const mes = mesEscolhido && compararMeses(mesEscolhido, mesAtual) <= 0 ? mesEscolhido : mesAtual;
  const [exporting, setExporting] = useState(false);
  const { quotes } = useAllQuotes();
  const { settings } = useSettings();

  const { trips, loading, error } = useTrips(
    inicioDoMes(somarMeses(mes, -(MESES_NA_SERIE - 1))),
    fimDoMes(mes)
  );

  const resumo = resumirMes(trips, mes);
  const frases = frasesDeInsight(trips, mes, hoje);
  const serie = serieMensal(trips, mes, hoje, MESES_NA_SERIE);
  // A escala considera a projeção do mês em andamento, para o contorno caber na barra.
  const maiorMes = Math.max(
    ...serie.map((ponto) => Math.max(ponto.totalCentavos, ponto.projecaoCentavos ?? 0))
  );
  const mesParcial = serie.find((ponto) => ponto.parcial);
  const grupos = agruparPorDia(viagensDoMes(trips, mes), hoje);
  // O orçamento é do mês em andamento: some ao olhar meses anteriores.
  const orcamento =
    compararMeses(mes, mesAtual) === 0 ? resumirOrcamento(trips, settings.appBudget, hoje) : null;

  async function exportar(escopo: MesRef | 'todas') {
    setExporting(true);
    try {
      const viagens = escopo === 'todas' ? await repository.listarTodas() : viagensDoMes(trips, escopo);
      if (viagens.length === 0) {
        Alert.alert('Nada para exportar', 'Você ainda não registrou nenhuma viagem.');
        return;
      }
      await compartilharCsv(nomeArquivoCsv(escopo), gerarCsvViagens(viagens));
    } catch (exportError) {
      Alert.alert(
        'Não foi possível exportar',
        exportError instanceof ShareUnavailableError ? exportError.message : 'Tente de novo.'
      );
    } finally {
      setExporting(false);
    }
  }

  function confirmExport() {
    Alert.alert('Exportar CSV', 'Arquivo para abrir no Excel ou no Planilhas Google.', [
      { text: 'Cancelar', style: 'cancel' },
      ...(resumo.viagens > 0
        ? [{ text: `Só ${nomeDoMes(mes)}`, onPress: () => void exportar(mes) }]
        : []),
      { text: 'Todas as viagens', onPress: () => void exportar('todas') },
    ]);
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Histórico</ThemedText>
      <MonthSelector value={mes} onChange={setMesEscolhido} maximo={mesAtual} />
      {error ? <Notice icon="warning" message={error} /> : null}

      {!loading && orcamento ? <BudgetCard resumo={orcamento} /> : null}

      {loading ? (
        <ActivityIndicator
          color={theme.primary}
          accessibilityLabel="Carregando suas viagens"
          style={styles.loading}
        />
      ) : resumo.viagens === 0 ? (
        <EmptyState
          icon="history"
          title={`Nenhuma viagem em ${nomeDoMes(mes)}`}
          description="Para registrar uma viagem, escolha a origem e o destino no Início, toque em “Ver rota” e em “Comparar opções” e, na comparação, toque em “Registrar esta viagem”.">
          <Button title="Escolher uma rota" icon="route" onPress={() => router.navigate('/')} />
        </EmptyState>
      ) : (
        <>
          <SummaryTiles
            tiles={[
              { label: 'Total do mês', value: formatarCentavos(resumo.totalCentavos) },
              { label: 'Viagens', value: String(resumo.viagens) },
              { label: 'Média por viagem', value: formatarCentavos(resumo.mediaCentavos ?? 0) },
              {
                label: 'Economia estimada',
                value: formatarCentavos(resumo.economiaCentavos),
                accessibilityLabel: `Economia estimada em relação à opção mais cara: ${formatarCentavos(resumo.economiaCentavos)}`,
              },
            ]}
          />

          {frases.length > 0 ? (
            <SectionCard title="Destaques">
              <View style={styles.insights}>
                {frases.map((frase) => (
                  <View key={frase} style={styles.insight}>
                    <FirstLineAligned>
                      <Icon name="info" color={theme.primary} size={16} />
                    </FirstLineAligned>
                    <ThemedText type="small" style={styles.insightText}>
                      {frase}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </SectionCard>
          ) : null}

          <SectionCard title="Últimos 6 meses">
            <BarRows
              rows={serie.map((ponto) => {
                const rotulo = rotuloDoMes(ponto.mes);
                const valor = formatarCentavos(ponto.totalCentavos);
                const viagens = `${ponto.viagens} ${ponto.viagens === 1 ? 'viagem' : 'viagens'}`;
                const projecao =
                  ponto.projecaoCentavos !== null
                    ? `; no ritmo atual, deve fechar em ${formatarCentavos(ponto.projecaoCentavos)}`
                    : '';
                return {
                  key: rotulo,
                  label: ponto.parcial ? `${rotulo} (parcial)` : rotulo,
                  valueText: ponto.parcial ? `${valor} até agora` : valor,
                  fraction: maiorMes > 0 ? ponto.totalCentavos / maiorMes : 0,
                  partial: ponto.parcial,
                  projectedFraction:
                    ponto.projecaoCentavos !== null && maiorMes > 0
                      ? ponto.projecaoCentavos / maiorMes
                      : undefined,
                  highlighted: compararMeses(ponto.mes, mes) === 0,
                  accessibilityLabel: ponto.parcial
                    ? `${rotulo}, mês em andamento: ${valor} até agora, ${viagens}${projecao}`
                    : `${rotulo}: ${valor}, ${viagens}`,
                };
              })}
            />
            {mesParcial ? (
              <ThemedText type="small" themeColor="textSecondary">
                Barra tracejada: mês em andamento, com o gasto até agora.
                {mesParcial.projecaoCentavos !== null
                  ? ' O contorno mostra quanto o mês deve fechar no ritmo atual.'
                  : ''}
              </ThemedText>
            ) : null}
          </SectionCard>

          <SectionCard title="Por modo" description={`Gasto de ${nomeDoMes(mes)}`}>
            <BarRows
              rows={resumo.porModo.map((item) => {
                const percentual = Math.round(item.percentual);
                return {
                  key: item.modo,
                  label: TRIP_MODE_LABELS[item.modo],
                  icon: MODE_ICONS[modoDoComparador(item.modo)],
                  valueText: `${formatarCentavos(item.totalCentavos)} · ${percentual}%`,
                  fraction: item.percentual / 100,
                  accessibilityLabel: `${TRIP_MODE_LABELS[item.modo]}: ${formatarCentavos(item.totalCentavos)}, ${percentual}% do gasto, ${item.viagens} ${item.viagens === 1 ? 'viagem' : 'viagens'}`,
                };
              })}
            />
          </SectionCard>

          <View style={styles.list}>
            <ThemedText type="smallBold" accessibilityRole="header" style={styles.sectionTitle}>
              Viagens
            </ThemedText>
            <TripList
              groups={grupos}
              onOpen={(trip) =>
                router.push({ pathname: '/viagem/[id]', params: { id: String(trip.id) } })
              }
            />
          </View>
        </>
      )}

      {quotes.length > 0 ? (
        <ExpensiveHoursSection quotes={quotes} tipoInicial={tipoDeDia(hoje)} />
      ) : null}

      <Button
        title="Exportar CSV"
        icon="share"
        variant="outline"
        loading={exporting}
        onPress={confirmExport}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: Spacing.five,
  },
  insights: {
    gap: Spacing.two,
  },
  insight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  insightText: {
    flex: 1,
  },
  list: {
    gap: Spacing.three,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
  },
});
