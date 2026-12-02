import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { EndpointRow } from '@/components/endpoint-row';
import { Screen } from '@/components/screen';
import { TripForm, type TripFormResult } from '@/components/trip-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { describeTripError } from '@/db/trips-repository';
import { useTheme } from '@/hooks/use-theme';
import { useTripsRepository } from '@/hooks/use-trips';
import { formatarCentavos } from '@/lib/currency';
import { formatarDistancia } from '@/lib/routing';
import type { Trip } from '@/lib/trips';

type LoadState = { status: 'loading' } | { status: 'ready'; trip: Trip } | { status: 'missing' };

export default function EditarViagemScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = Number(id);
  const repository = useTripsRepository();
  // Carregada uma vez: o formulário não muda nem some enquanto o modal fecha após excluir.
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const request = Number.isInteger(tripId) ? repository.buscarPorId(tripId) : Promise.resolve(null);
    request
      .then((trip) => {
        if (active) setState(trip ? { status: 'ready', trip } : { status: 'missing' });
      })
      .catch(() => {
        if (active) setState({ status: 'missing' });
      });
    return () => {
      active = false;
    };
  }, [repository, tripId]);

  if (state.status === 'loading') {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando a viagem" />
      </Screen>
    );
  }

  if (state.status === 'missing') {
    return (
      <Screen variant="stack">
        <EmptyState icon="history" title="Viagem não encontrada" description="Ela pode ter sido excluída.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  const { trip } = state;

  async function save(result: TripFormResult) {
    try {
      await repository.atualizar(trip.id, {
        realizadaEm: result.realizadaEm,
        custoRealCentavos: result.custoRealCentavos,
        observacao: result.observacao,
      });
      router.back();
      return null;
    } catch (error) {
      return describeTripError(error);
    }
  }

  function confirmDelete() {
    Alert.alert(
      'Excluir viagem?',
      `A viagem de “${trip.origemNome}” para “${trip.destinoNome}” será removida do histórico.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            repository
              .excluir(trip.id)
              .then(() => router.back())
              .catch(() => Alert.alert('Não foi possível excluir', 'Tente de novo.'));
          },
        },
      ]
    );
  }

  return (
    <Screen variant="stack">
      <ThemedView type="backgroundElement" style={styles.route}>
        <EndpointRow ponto="origem" nome={trip.origemNome} numberOfLines={2} />
        <EndpointRow ponto="destino" nome={trip.destinoNome} numberOfLines={2} />
        <ThemedText type="small" themeColor="textSecondary">
          {formatarDistancia(trip.distanciaM)} de carro
        </ThemedText>
      </ThemedView>

      <TripForm
        initialMode={trip.modo}
        initialDate={new Date(trip.realizadaEm)}
        initialPaidCentavos={trip.custoRealCentavos}
        initialNote={trip.observacao}
        estimateFor={() => `Estimativa registrada: ${formatarCentavos(trip.custoEstimadoCentavos)}.`}
        submitLabel="Salvar"
        onSubmit={save}
        onDelete={confirmDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
  route: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
