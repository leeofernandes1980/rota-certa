import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { PlaceListItem } from '@/components/place-list-item';
import { PlaceShortcut } from '@/components/place-shortcut';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { usePlaces } from '@/hooks/use-places';
import { useTheme } from '@/hooks/use-theme';
import { groupPlacesForHome, type Place, type PlaceType } from '@/lib/places';

export default function InicioScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { places, loading, error } = usePlaces();
  const { casa, trabalho, outros } = groupPlacesForHome(places);

  function addPlace(tipo?: PlaceType) {
    router.push(tipo ? { pathname: '/local/novo', params: { tipo } } : '/local/novo');
  }

  function openPlace(place: Place) {
    router.push({ pathname: '/local/[id]', params: { id: String(place.id) } });
  }

  if (loading) {
    return (
      <Screen contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando seus locais" />
      </Screen>
    );
  }

  const title = <ThemedText type="subtitle">Para onde vamos?</ThemedText>;
  const errorNotice = error ? <Notice icon="warning" message={error} /> : null;
  const shortcuts = (
    <View style={styles.shortcuts}>
      <PlaceShortcut
        tipo="casa"
        place={casa}
        onPress={() => (casa ? openPlace(casa) : addPlace('casa'))}
      />
      <PlaceShortcut
        tipo="trabalho"
        place={trabalho}
        onPress={() => (trabalho ? openPlace(trabalho) : addPlace('trabalho'))}
      />
    </View>
  );

  if (places.length === 0) {
    return (
      <Screen>
        {title}
        {errorNotice}
        <EmptyState
          icon="map"
          title="Comece salvando seus lugares"
          description="Cadastre sua casa, seu trabalho e os endereços que você mais visita para comparar o caminho com poucos toques."
        />
        {shortcuts}
        <Button title="Adicionar outro local" variant="outline" icon="add" onPress={() => addPlace()} />
      </Screen>
    );
  }

  return (
    <Screen>
      {title}
      {errorNotice}
      {shortcuts}

      <SectionCard title="Outros locais">
        {outros.length > 0 ? (
          <View>
            {outros.map((place, index) => (
              <PlaceListItem
                key={place.id}
                place={place}
                divider={index > 0}
                onPress={() => openPlace(place)}
              />
            ))}
          </View>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Salve outros lugares que você frequenta, como a academia, a escola ou a casa de alguém.
          </ThemedText>
        )}
      </SectionCard>

      <Button title="Adicionar local" icon="add" onPress={() => addPlace()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
  },
  shortcuts: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
});
