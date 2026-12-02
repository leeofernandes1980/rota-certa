import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PlaceListItem } from '@/components/place-list-item';
import { PlaceShortcut } from '@/components/place-shortcut';
import { RoutePlanner } from '@/components/route-planner';
import { Screen } from '@/components/screen';
import { SectionCard } from '@/components/section-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useLocationPermission } from '@/hooks/use-location-permission';
import { usePlaces } from '@/hooks/use-places';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import { getKnownPosition, openAppSettings } from '@/lib/location';
import { groupPlacesForHome, type Place, type PlaceType } from '@/lib/places';
import {
  availableEndpoint,
  buildRouteParams,
  describeEndpoint,
  getDefaultOrigin,
  isSameEndpoint,
  type Endpoint,
} from '@/lib/route-endpoints';

export default function InicioScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { places, loading, error } = usePlaces();
  const { permission, request: requestPermission } = useLocationPermission();
  // `null` = sem escolha: a origem usada é a padrão.
  const [origemEscolhida, setOrigemEscolhida] = useState<Endpoint | null>(null);
  const [destinoEscolhido, setDestinoEscolhido] = useState<Endpoint | null>(null);
  const [knownPosition, setKnownPosition] = useState<Coordinates | null>(null);

  const locationGranted = permission?.status === 'granted';
  const locationDenied = permission?.status === 'denied';

  useEffect(() => {
    if (!locationGranted) return;
    let active = true;
    // Sem ligar o GPS: só a última posição conhecida, para priorizar resultados na busca.
    getKnownPosition().then((position) => {
      if (active && position) setKnownPosition(position);
    });
    return () => {
      active = false;
    };
  }, [locationGranted]);

  const chosenOrigin = availableEndpoint(origemEscolhida, places);
  const origem = chosenOrigin ?? getDefaultOrigin(places, locationDenied);
  const destino = availableEndpoint(destinoEscolhido, places);
  const near = knownPosition ?? (origem ? describeEndpoint(origem, places)?.coordenadas : null) ?? null;
  const { casa, trabalho, outros } = groupPlacesForHome(places);

  function addPlace(tipo?: PlaceType) {
    router.push(tipo ? { pathname: '/local/novo', params: { tipo } } : '/local/novo');
  }

  function editPlace(place: Place) {
    router.push({ pathname: '/local/[id]', params: { id: String(place.id) } });
  }

  function openRoute(from: Endpoint, to: Endpoint) {
    const params = buildRouteParams(from, to, places);
    if (params) router.push({ pathname: '/rota', params });
  }

  function swap() {
    setOrigemEscolhida(destino);
    setDestinoEscolhido(origem);
  }

  function goTo(place: Place) {
    const target: Endpoint = { tipo: 'local', localId: place.id };
    setDestinoEscolhido(target);

    if (!origem) {
      Alert.alert(
        'Escolha a origem',
        'Sem acesso à sua localização, escolha de onde você vai sair em “Traçar rota”.'
      );
      return;
    }
    if (isSameEndpoint(origem, target, places)) {
      Alert.alert(
        'Origem e destino iguais',
        `“${place.nome}” já é a origem da rota. Escolha outra origem em “Traçar rota”.`
      );
      return;
    }
    openRoute(origem, target);
  }

  function showPlaceActions(place: Place) {
    Alert.alert(place.nome, place.endereco, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Editar', onPress: () => editPlace(place) },
      { text: 'Ir para cá', onPress: () => goTo(place) },
    ]);
  }

  if (loading) {
    return (
      <Screen contentStyle={styles.loading}>
        <ActivityIndicator color={theme.primary} accessibilityLabel="Carregando seus locais" />
      </Screen>
    );
  }

  let locationNotice: string | null = null;
  if (locationDenied) {
    if (origem?.tipo === 'atual') {
      locationNotice =
        'Sem acesso à sua localização. Permita o acesso para traçar a rota a partir de onde você está, ou escolha um local salvo como origem.';
    } else if (!chosenOrigin) {
      locationNotice = places[0]
        ? `Sem acesso à sua localização, a origem passou a ser “${places[0].nome}”. Para sair de onde você está, permita o acesso à localização.`
        : 'Sem acesso à sua localização. Permita o acesso ou salve um local para usar como origem.';
    }
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Para onde vamos?</ThemedText>
      {error ? <Notice icon="warning" message={error} /> : null}
      {locationNotice ? (
        <Notice
          icon="locationOff"
          message={locationNotice}
          action={
            permission?.canAskAgain
              ? { label: 'Permitir localização', onPress: () => void requestPermission() }
              : { label: 'Abrir configurações', onPress: () => void openAppSettings() }
          }
        />
      ) : null}

      <RoutePlanner
        places={places}
        origem={origem}
        destino={destino}
        onChangeOrigem={setOrigemEscolhida}
        onChangeDestino={setDestinoEscolhido}
        onSwap={swap}
        onSubmit={() => {
          if (origem && destino) openRoute(origem, destino);
        }}
        near={near}
        locationDenied={locationDenied}
      />

      <View style={styles.shortcuts}>
        <PlaceShortcut
          tipo="casa"
          place={casa}
          onPress={() => (casa ? showPlaceActions(casa) : addPlace('casa'))}
        />
        <PlaceShortcut
          tipo="trabalho"
          place={trabalho}
          onPress={() => (trabalho ? showPlaceActions(trabalho) : addPlace('trabalho'))}
        />
      </View>

      <SectionCard title={places.length > 0 ? 'Outros locais' : 'Seus locais'}>
        {outros.length > 0 ? (
          <View>
            {outros.map((place, index) => (
              <PlaceListItem
                key={place.id}
                place={place}
                divider={index > 0}
                onPress={() => showPlaceActions(place)}
              />
            ))}
          </View>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            {places.length > 0
              ? 'Salve outros lugares que você frequenta, como a academia, a escola ou a casa de alguém.'
              : 'Cadastre sua casa, seu trabalho e os endereços que você mais visita para traçar rotas com poucos toques.'}
          </ThemedText>
        )}
      </SectionCard>

      <Button title="Adicionar local" variant="outline" icon="add" onPress={() => addPlace()} />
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
