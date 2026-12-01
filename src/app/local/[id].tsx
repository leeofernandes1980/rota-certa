import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { PlaceForm } from '@/components/place-form';
import { Screen } from '@/components/screen';
import { describePlaceError } from '@/db/places-repository';
import { usePlaces, usePlacesRepository } from '@/hooks/use-places';
import { useTheme } from '@/hooks/use-theme';
import { getTakenUniqueTypes, type Place, type PlaceInput } from '@/lib/places';

type LoadState = { status: 'loading' } | { status: 'ready'; place: Place } | { status: 'missing' };

export default function EditarLocalScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = Number(id);
  const repository = usePlacesRepository();
  const { places, loading: loadingPlaces } = usePlaces();
  // Carregado uma vez: o formulário não muda nem some enquanto o modal fecha após excluir.
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const request = Number.isInteger(placeId)
      ? repository.buscarPorId(placeId)
      : Promise.resolve(null);
    request
      .then((place) => {
        if (active) setState(place ? { status: 'ready', place } : { status: 'missing' });
      })
      .catch(() => {
        if (active) setState({ status: 'missing' });
      });
    return () => {
      active = false;
    };
  }, [repository, placeId]);

  if (state.status === 'loading' || loadingPlaces) {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} />
      </Screen>
    );
  }

  if (state.status === 'missing') {
    return (
      <Screen variant="stack">
        <EmptyState
          icon="place"
          title="Local não encontrado"
          description="Ele pode ter sido excluído.">
          <Button title="Voltar" variant="outline" onPress={() => router.back()} />
        </EmptyState>
      </Screen>
    );
  }

  const { place } = state;

  async function save(input: PlaceInput) {
    try {
      await repository.atualizar(place.id, input);
      router.back();
      return null;
    } catch (error) {
      return describePlaceError(error);
    }
  }

  function confirmDelete() {
    Alert.alert('Excluir local?', `“${place.nome}” será removido dos seus locais salvos.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          repository
            .excluir(place.id)
            .then(() => router.back())
            .catch(() => Alert.alert('Não foi possível excluir', 'Tente de novo.'));
        },
      },
    ]);
  }

  return (
    <Screen variant="stack">
      <PlaceForm
        initialValues={{
          nome: place.nome,
          tipo: place.tipo,
          location: {
            endereco: place.endereco,
            latitude: place.latitude,
            longitude: place.longitude,
          },
        }}
        takenTypes={getTakenUniqueTypes(places, place.id)}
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
});
