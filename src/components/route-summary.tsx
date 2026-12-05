import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CorridorNotice } from '@/components/corridor-notice';
import { EndpointRow } from '@/components/endpoint-row';
import { FirstLineAligned } from '@/components/first-line-aligned';
import { InfoHint } from '@/components/info-hint';
import { Notice } from '@/components/notice';
import { Skeleton } from '@/components/skeleton';
import { LabelText } from '@/components/label-text';
import { ThemedText } from '@/components/themed-text';
import type { CorredorCritico, SentidoViagem } from '@/constants/cidades';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { RouteState } from '@/hooks/use-route';
import { useTheme } from '@/hooks/use-theme';
import { openAppSettings } from '@/lib/location';
import { formatarDistancia, formatarDuracao } from '@/lib/routing';
import type { SituacaoPico } from '@/lib/transito';

/** Quanto o cartão sobe por cima da borda inferior do mapa (cantos arredondados). */
export const ROUTE_SUMMARY_OVERLAP = 20;

export type RouteSummaryProps = {
  origemNome: string;
  destinoNome: string;
  state: RouteState;
  /** Corredores críticos por onde a rota passa. */
  corredores: readonly CorredorCritico[];
  /** Situação do pico agora, para o aviso dos corredores. */
  situacao: SituacaoPico;
  sentidoCongestionado: SentidoViagem | null;
  onRetry: () => void;
  /** Abre a comparação de custo e tempo com a rota pronta. */
  onCompare: () => void;
};

/**
 * Cartão inferior da tela da rota: origem e destino, distância, tempo e próximos passos.
 *
 * Com fonte grande o conteúdo pode não caber: o cartão encolhe até o espaço que o mapa deixa
 * (o mapa tem altura mínima na tela) e o conteúdo rola por dentro, enquanto os botões e a
 * atribuição ficam fixos no rodapé, sempre alcançáveis. Com fonte normal tudo cabe e o cartão
 * tem a altura do conteúdo.
 */
export function RouteSummary({
  origemNome,
  destinoNome,
  state,
  corredores,
  situacao,
  sentidoCongestionado,
  onRetry,
  onCompare,
}: RouteSummaryProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const horizontalPadding = {
    paddingLeft: insets.left + Spacing.three,
    paddingRight: insets.right + Spacing.three,
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={horizontalPadding}
        keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <View style={styles.endpoints}>
            <EndpointRow ponto="origem" nome={origemNome} />
            <EndpointRow ponto="destino" nome={destinoNome} />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />

          {state.status === 'ready' ? (
            <>
              <View style={styles.stats}>
                <Stat
                  value={formatarDistancia(state.rota.distanciaMetros)}
                  label="Distância"
                  accessibilityPrefix="Distância"
                />
                <Stat
                  value={formatarDuracao(state.rota.duracaoSegundos)}
                  label="De carro"
                  accessibilityPrefix="Tempo estimado de carro"
                />
              </View>
              <InfoHint text="Tempo sem considerar o trânsito" />
              <CorridorNotice
                corredores={corredores}
                situacao={situacao}
                sentidoCongestionado={sentidoCongestionado}
              />
            </>
          ) : state.status === 'error' ? (
            <Notice icon="warning" message={state.message} />
          ) : (
            <>
              <View style={styles.stats}>
                <View style={styles.stat}>
                  <Skeleton width={104} height={30} />
                  <Skeleton width={64} height={14} />
                </View>
                <View style={styles.stat}>
                  <Skeleton width={88} height={30} />
                  <Skeleton width={56} height={14} />
                </View>
              </View>
              <View style={styles.hint} accessibilityLiveRegion="polite">
                <FirstLineAligned>
                  <ActivityIndicator size="small" color={theme.primary} />
                </FirstLineAligned>
                <ThemedText type="small" themeColor="textSecondary" style={styles.hintText}>
                  {state.status === 'locating' ? 'Obtendo sua localização…' : 'Calculando a rota…'}
                </ThemedText>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View style={[horizontalPadding, { paddingBottom: insets.bottom + Spacing.three }]}>
        <View style={styles.content}>
          {state.status === 'ready' ? (
            <Button title="Comparar opções" icon="compare" onPress={onCompare} />
          ) : null}
          {state.status === 'error' ? (
            <>
              <Button title="Tentar novamente" onPress={onRetry} />
              {state.canOpenSettings ? (
                <Button
                  title="Abrir configurações"
                  variant="outline"
                  onPress={() => void openAppSettings()}
                />
              ) : null}
            </>
          ) : null}
          <ThemedText type="small" themeColor="textSecondary" style={styles.attribution}>
            Rota calculada pelo OSRM · Dados © colaboradores do OpenStreetMap
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

function Stat({
  value,
  label,
  accessibilityPrefix,
}: {
  value: string;
  label: string;
  accessibilityPrefix: string;
}) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${accessibilityPrefix}: ${value}`}>
      <LabelText style={styles.statValue}>{value}</LabelText>
      <LabelText type="small" themeColor="textSecondary">
        {label}
      </LabelText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    // Pode encolher abaixo da altura do conteúdo; a rolagem interna cuida do excesso.
    flexShrink: 1,
    gap: Spacing.three,
    marginTop: -ROUTE_SUMMARY_OVERLAP,
    borderTopLeftRadius: ROUTE_SUMMARY_OVERLAP,
    borderTopRightRadius: ROUTE_SUMMARY_OVERLAP,
    paddingTop: Spacing.three,
    boxShadow: '0 -2px 12px rgba(0, 0, 0, 0.15)',
  },
  scroll: {
    // Altura do conteúdo quando cabe (o padrão do ScrollView é ocupar todo o espaço livre).
    flexGrow: 0,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  endpoints: {
    gap: Spacing.two,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.five,
    rowGap: Spacing.two,
  },
  stat: {
    gap: Spacing.one,
  },
  statValue: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 700,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  hintText: {
    flex: 1,
  },
  attribution: {
    fontSize: 12,
    lineHeight: 16,
  },
});
