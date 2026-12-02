import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { EndpointBadge } from '@/components/endpoint-badge';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import { regionForCoordinates } from '@/lib/map-region';

export type RouteMapProps = {
  origem: Coordinates | null;
  destino: Coordinates | null;
  /** Nomes mostrados ao tocar nos marcadores. */
  origemNome?: string;
  destinoNome?: string;
  /** Traçado da rota. Enquanto não chega, o mapa enquadra só a origem e o destino. */
  coordenadas: Coordinates[] | null;
  /** Altura, em pontos, coberta por algo sobre a borda inferior do mapa (ex.: um cartão). */
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
};

type ColorScheme = 'light' | 'dark';

/** Margem, em pontos, entre a rota e as bordas do mapa ao enquadrar. */
const FIT_MARGIN = 56;
const MARKER_SIZE = 30;
/** No Android o marcador é ancorado pela base; os selos redondos ficam centralizados no ponto. */
const MARKER_ANCHOR = { x: 0.5, y: 0.5 };

/**
 * Mapa com a rota: polilinha na cor principal, marcadores A (origem) e B (destino) e
 * enquadramento automático com margem. Segue o tema claro/escuro do app.
 */
export function RouteMap(props: RouteMapProps) {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // No Android o estilo claro/escuro só é aplicado quando o mapa é criado (é uma opção inicial
  // do Google Maps). Por isso, ao trocar o tema, o mapa é recriado com a `key`.
  return <ThemedRouteMap key={scheme} scheme={scheme} {...props} />;
}

function ThemedRouteMap({
  scheme,
  origem,
  destino,
  origemNome,
  destinoNome,
  coordenadas,
  bottomInset = 0,
  style,
}: RouteMapProps & { scheme: ColorScheme }) {
  const theme = useTheme();
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const hasRoute = !!coordenadas && coordenadas.length > 1;

  const framePoints = useMemo(() => {
    if (coordenadas && coordenadas.length > 0) return coordenadas;
    return [origem, destino].filter((point): point is Coordinates => point !== null);
  }, [coordenadas, origem, destino]);

  // Só vale na criação do mapa, para ele já abrir perto dos pontos; depois, quem posiciona a
  // câmera é o enquadramento abaixo.
  const [initialRegion] = useState(() => regionForCoordinates(framePoints));

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || framePoints.length === 0) return;

    if (framePoints.length === 1) {
      // Com um ponto só, o enquadramento iria para o zoom máximo.
      map.animateToRegion(regionForCoordinates(framePoints), 300);
      return;
    }
    map.fitToCoordinates(framePoints, {
      edgePadding: {
        top: FIT_MARGIN,
        right: FIT_MARGIN,
        bottom: FIT_MARGIN + bottomInset,
        left: FIT_MARGIN,
      },
      animated: true,
    });
  }, [ready, framePoints, bottomInset]);

  return (
    <MapView
      ref={mapRef}
      style={[styles.map, style]}
      initialRegion={initialRegion}
      userInterfaceStyle={scheme}
      // Mantém o logotipo e os créditos do mapa visíveis acima do que cobre a borda inferior.
      mapPadding={{ top: 0, right: 0, bottom: bottomInset, left: 0 }}
      onMapReady={() => setReady(true)}
      toolbarEnabled={false}
      loadingEnabled
      loadingIndicatorColor={theme.primary}
      loadingBackgroundColor={theme.backgroundElement}
      accessibilityLabel={hasRoute ? 'Mapa com a rota de carro' : 'Mapa'}>
      {hasRoute ? (
        <Polyline
          coordinates={coordenadas}
          strokeColor={theme.primary}
          strokeWidth={5}
          lineCap="round"
          lineJoin="round"
        />
      ) : null}
      {origem ? (
        <Marker
          coordinate={origem}
          anchor={MARKER_ANCHOR}
          title="Origem"
          description={origemNome}
          zIndex={2}>
          <EndpointBadge ponto="origem" size={MARKER_SIZE} />
        </Marker>
      ) : null}
      {destino ? (
        <Marker
          coordinate={destino}
          anchor={MARKER_ANCHOR}
          title="Destino"
          description={destinoNome}
          zIndex={3}>
          <EndpointBadge ponto="destino" size={MARKER_SIZE} />
        </Marker>
      ) : null}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});
