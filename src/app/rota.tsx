import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { RouteMap } from '@/components/route-map';
import { ROUTE_SUMMARY_OVERLAP, RouteSummary } from '@/components/route-summary';
import { Screen } from '@/components/screen';
import { useCurrentMinute } from '@/hooks/use-current-minute';
import { useRoute } from '@/hooks/use-route';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { corredoresDaRota } from '@/lib/corredores';
import {
  buildComparisonParams,
  parseRouteTarget,
  routeTargetAddress,
  routeTargetName,
  type RouteTarget,
} from '@/lib/route-endpoints';
import { cidadeDaViagem, sentidoCongestionado, situacaoDoPico } from '@/lib/transito';

type RotaParams = {
  origem?: string;
  origemNome?: string;
  origemEndereco?: string;
  destino?: string;
  destinoNome?: string;
  destinoEndereco?: string;
};

export default function RotaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<RotaParams>();
  const origem = useMemo(
    () => parseRouteTarget(params.origem, params.origemNome, params.origemEndereco),
    [params.origem, params.origemNome, params.origemEndereco]
  );
  const destino = useMemo(
    () => parseRouteTarget(params.destino, params.destinoNome, params.destinoEndereco),
    [params.destino, params.destinoNome, params.destinoEndereco]
  );

  if (!origem || !destino) {
    return (
      <Screen variant="stack">
        <EmptyState
          icon="map"
          title="Rota indisponível"
          description="Não foi possível abrir esta rota. Volte e escolha a origem e o destino de novo.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  return <RouteView origem={origem} destino={destino} />;
}

function RouteView({ origem, destino }: { origem: RouteTarget; destino: RouteTarget }) {
  const router = useRouter();
  const theme = useTheme();
  const { settings } = useSettings();
  const currentMinute = useCurrentMinute();
  const route = useRoute(origem, destino);
  const origemNome = routeTargetName(origem);
  const destinoNome = routeTargetName(destino);
  const trajeto =
    route.origem && route.destino ? { origem: route.origem, destino: route.destino } : null;
  const cidade = cidadeDaViagem(trajeto);
  const corredores = route.status === 'ready' ? corredoresDaRota(route.rota.ruas, cidade) : [];

  function compare() {
    if (route.status !== 'ready') return;
    // `dismissTo` fecha esta tela e abre Comparar nas abas que já estão na pilha. Com
    // `navigate`, o Stack empilharia uma segunda cópia das abas por cima desta tela.
    router.dismissTo({
      pathname: '/comparar',
      params: buildComparisonParams({
        origemNome,
        destinoNome,
        origemAtual: origem.tipo === 'atual',
        origemEndereco: routeTargetAddress(origem),
        destinoEndereco: routeTargetAddress(destino),
        distanciaMetros: route.rota.distanciaMetros,
        duracaoSegundos: route.rota.duracaoSegundos,
        trajeto,
        corredores: corredores.map(({ id }) => id),
      }),
    });
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <RouteMap
        origem={route.origem}
        destino={route.destino}
        origemNome={origemNome}
        destinoNome={destinoNome}
        coordenadas={route.status === 'ready' ? route.rota.coordenadas : null}
        bottomInset={ROUTE_SUMMARY_OVERLAP}
        style={styles.map}
      />
      <RouteSummary
        origemNome={origemNome}
        destinoNome={destinoNome}
        state={route}
        corredores={corredores}
        situacao={situacaoDoPico(currentMinute, trajeto, settings.traffic)}
        sentidoCongestionado={sentidoCongestionado(currentMinute, cidade, settings.traffic)}
        onRetry={route.retry}
        onCompare={compare}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    // Com fonte grande o cartão cresce; o mapa nunca fica com menos de 40% da altura.
    minHeight: '40%',
  },
});
