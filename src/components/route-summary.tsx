import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { EndpointBadge } from '@/components/endpoint-badge';
import { FirstLineAligned } from '@/components/first-line-aligned';
import { Icon } from '@/components/icon';
import { Notice } from '@/components/notice';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { RouteState } from '@/hooks/use-route';
import { useTheme } from '@/hooks/use-theme';
import { openAppSettings } from '@/lib/location';
import { formatarDistancia, formatarDuracao } from '@/lib/routing';

/** Quanto o cartão sobe por cima da borda inferior do mapa (cantos arredondados). */
export const ROUTE_SUMMARY_OVERLAP = 20;

export type RouteSummaryProps = {
  origemNome: string;
  destinoNome: string;
  state: RouteState;
  onRetry: () => void;
};

/** Cartão inferior da tela da rota: origem e destino, distância, tempo e próximos passos. */
export function RouteSummary({ origemNome, destinoNome, state, onRetry }: RouteSummaryProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.background,
          paddingBottom: insets.bottom + Spacing.three,
          paddingLeft: insets.left + Spacing.three,
          paddingRight: insets.right + Spacing.three,
        },
      ]}>
      <View style={styles.content}>
        <View style={styles.endpoints}>
          <EndpointRow ponto="origem" label="Origem" nome={origemNome} />
          <EndpointRow ponto="destino" label="Destino" nome={destinoNome} />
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
            <View style={styles.hint}>
              <FirstLineAligned>
                <Icon name="info" color={theme.textSecondary} size={14} />
              </FirstLineAligned>
              <ThemedText type="small" themeColor="textSecondary" style={styles.hintText}>
                Tempo sem considerar o trânsito
              </ThemedText>
            </View>
            <Button title="Comparar opções" badge="Em breve" variant="outline" icon="compare" disabled />
          </>
        ) : state.status === 'error' ? (
          <>
            <Notice icon="warning" message={state.message} />
            <Button title="Tentar novamente" onPress={onRetry} />
            {state.canOpenSettings ? (
              <Button
                title="Abrir configurações"
                variant="outline"
                onPress={() => void openAppSettings()}
              />
            ) : null}
          </>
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

        <ThemedText type="small" themeColor="textSecondary" style={styles.attribution}>
          Rota calculada pelo OSRM · Dados © colaboradores do OpenStreetMap
        </ThemedText>
      </View>
    </View>
  );
}

function EndpointRow({
  ponto,
  label,
  nome,
}: {
  ponto: 'origem' | 'destino';
  label: string;
  nome: string;
}) {
  return (
    <View style={styles.endpointRow} accessible accessibilityLabel={`${label}: ${nome}`}>
      <EndpointBadge ponto={ponto} size={24} />
      <ThemedText type="smallBold" numberOfLines={1} style={styles.endpointName}>
        {nome}
      </ThemedText>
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
      <ThemedText style={styles.statValue}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: -ROUTE_SUMMARY_OVERLAP,
    borderTopLeftRadius: ROUTE_SUMMARY_OVERLAP,
    borderTopRightRadius: ROUTE_SUMMARY_OVERLAP,
    paddingTop: Spacing.three,
    boxShadow: '0 -2px 12px rgba(0, 0, 0, 0.15)',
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
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  endpointName: {
    flex: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.five,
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
