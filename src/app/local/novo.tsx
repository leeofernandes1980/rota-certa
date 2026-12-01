import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { PlaceForm } from '@/components/place-form';
import { Screen } from '@/components/screen';
import { describePlaceError } from '@/db/places-repository';
import { usePlaces, usePlacesRepository } from '@/hooks/use-places';
import { useTheme } from '@/hooks/use-theme';
import { getTakenUniqueTypes, isPlaceType, type PlaceInput, type PlaceType } from '@/lib/places';

export default function NovoLocalScreen() {
  const router = useRouter();
  const theme = useTheme();
  const params = useLocalSearchParams<{ tipo?: string }>();
  const repository = usePlacesRepository();
  const { places, loading } = usePlaces();

  if (loading) {
    return (
      <Screen variant="stack" contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} />
      </Screen>
    );
  }

  const takenTypes = getTakenUniqueTypes(places);
  // "Adicionar casa"/"Adicionar trabalho" já chegam com o tipo escolhido, se ainda estiver livre.
  const requested: PlaceType = isPlaceType(params.tipo) ? params.tipo : 'outro';
  const initialTipo = takenTypes.includes(requested) ? 'outro' : requested;

  async function save(input: PlaceInput) {
    try {
      await repository.criar(input);
      router.back();
      return null;
    } catch (error) {
      return describePlaceError(error);
    }
  }

  return (
    <Screen variant="stack">
      <PlaceForm
        initialValues={{ nome: '', tipo: initialTipo, location: null }}
        takenTypes={takenTypes}
        onSubmit={save}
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
