import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { EndpointRow } from '@/components/endpoint-row';
import { Screen } from '@/components/screen';
import { useToast } from '@/components/toast';
import { TripForm, type TripFormResult } from '@/components/trip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { describeTripError } from '@/db/trips-repository';
import { useSettings } from '@/hooks/use-settings';
import { useTripsRepository } from '@/hooks/use-trips';
import { calcularOpcoes, classificarOpcoes } from '@/lib/comparador';
import { centavos, formatarFaixaReais, formatarReais } from '@/lib/currency';
import {
  parseRegisterTripParams,
  type ComparisonRoute,
  type RegisterTripParams,
} from '@/lib/route-endpoints';
import { formatarDistancia, formatarDuracao } from '@/lib/routing';
import { modoDoComparador, registroDaOpcao, tripModeDoComparador, type TripMode } from '@/lib/trips';

export default function NovaViagemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Partial<RegisterTripParams>>();
  const dados = useMemo(
    () =>
      parseRegisterTripParams({
        origemNome: params.origemNome,
        destinoNome: params.destinoNome,
        distancia: params.distancia,
        duracao: params.duracao,
        origem: params.origem,
        destino: params.destino,
        corredores: params.corredores,
        partida: params.partida,
      }),
    [
      params.origemNome,
      params.destinoNome,
      params.distancia,
      params.duracao,
      params.origem,
      params.destino,
      params.corredores,
      params.partida,
    ]
  );

  if (!dados) {
    return (
      <Screen variant="stack">
        <EmptyState
          icon="history"
          title="Viagem indisponível"
          description="Não foi possível abrir o registro. Volte, compare as opções de uma rota e toque em “Registrar esta viagem”.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  return <NovaViagem rota={dados.rota} partidaMinutos={dados.partidaMinutos} />;
}

function NovaViagem({ rota, partidaMinutos }: { rota: ComparisonRoute; partidaMinutos: number }) {
  const router = useRouter();
  const showToast = useToast();
  const repository = useTripsRepository();
  const { settings } = useSettings();

  const opcoes = calcularOpcoes({
    distanciaMetros: rota.distanciaMetros,
    duracaoBaseSegundos: rota.duracaoSegundos,
    partidaMinutos,
    ajustes: settings,
    trajeto: rota.trajeto,
  });
  // Mesma ordem e mesmo "Melhor equilíbrio" da tela Comparar (mesmos ajustes e preferência).
  const classificadas = classificarOpcoes(opcoes, settings.comparison.preference);
  const choices = classificadas.map((opcao) => ({
    modo: tripModeDoComparador(opcao.modo),
    custo: formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo),
    tempo: formatarDuracao(opcao.tempoSegundos),
    selo: opcao.selos.includes('melhor-equilibrio') ? 'Melhor equilíbrio' : undefined,
  }));

  function estimateFor(modo: TripMode): string {
    const opcao = opcoes.find((item) => tripModeDoComparador(item.modo) === modo);
    if (!opcao) return '';
    return centavos(opcao.custoMinimo) === centavos(opcao.custoMaximo)
      ? `Estimativa: ${formatarReais(opcao.custo)}.`
      : `Estimativa: ${formatarFaixaReais(opcao.custoMinimo, opcao.custoMaximo)} (varia com a tarifa dinâmica).`;
  }

  async function save(result: TripFormResult) {
    try {
      await repository.criar({
        realizadaEm: result.realizadaEm,
        origemNome: rota.origemNome,
        destinoNome: rota.destinoNome,
        distanciaM: Math.round(rota.distanciaMetros),
        ...registroDaOpcao(opcoes, modoDoComparador(result.modo)),
        custoRealCentavos: result.custoRealCentavos,
        observacao: result.observacao,
      });
    } catch (error) {
      return describeTripError(error);
    }

    router.back();
    showToast({
      message: 'Viagem registrada.',
      // `dismissTo` volta para as abas existentes (fechando o modal, se ainda estiver na pilha).
      // Com `navigate`, o Stack empilharia uma nova cópia das abas acima do modal.
      action: { label: 'Ver histórico', onPress: () => router.dismissTo('/historico') },
    });
    return null;
  }

  return (
    <Screen variant="stack">
      <ThemedView type="backgroundElement" style={styles.route}>
        <EndpointRow ponto="origem" nome={rota.origemNome} numberOfLines={2} />
        <EndpointRow ponto="destino" nome={rota.destinoNome} numberOfLines={2} />
        <ThemedText type="small" themeColor="textSecondary">
          {formatarDistancia(rota.distanciaMetros)} de carro
        </ThemedText>
      </ThemedView>

      <TripForm
        modeChoices={choices}
        initialMode={choices[0].modo}
        initialDate={new Date()}
        initialPaidCentavos={null}
        initialNote={null}
        estimateFor={estimateFor}
        submitLabel="Registrar viagem"
        onSubmit={save}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  route: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
