import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { EndpointBadge } from '@/components/endpoint-badge';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/lib/address';
import {
  cameraForFrame,
  regionForFrame,
  type MapCamera,
  type MapFrame,
  type MapRegion,
} from '@/lib/map-region';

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
type Size = { width: number; height: number };

/** Margem, em pontos, entre a rota e as bordas da área visível do mapa. */
const FRAME_MARGIN = 56;
const MARKER_SIZE = 30;
/** No Android o marcador é ancorado pela base; os selos redondos ficam centralizados no ponto. */
const MARKER_ANCHOR = { x: 0.5, y: 0.5 };

/**
 * Mapa com a rota: polilinha na cor principal, marcadores A (origem) e B (destino) e
 * enquadramento com margem. Segue o tema claro/escuro do app.
 */
export function RouteMap(props: RouteMapProps) {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // No Android o estilo claro/escuro só é aplicado quando o mapa é criado (é uma opção inicial
  // do Google Maps). Por isso, ao trocar o tema, o mapa é recriado com a `key`.
  return <ThemedRouteMap key={scheme} scheme={scheme} {...props} />;
}

/**
 * O mapa só é criado depois de medido: o enquadramento inicial já sai com o tamanho e a proporção
 * reais da área visível (src/lib/map-region.ts), sem depender de quando o mapa nativo aplica
 * um enquadramento.
 */
function ThemedRouteMap({ style, ...props }: RouteMapProps & { scheme: ColorScheme }) {
  const theme = useTheme();
  const [size, setSize] = useState<Size | null>(null);

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) return;
    setSize((current) =>
      current && current.width === width && current.height === height ? current : { width, height }
    );
  }

  return (
    <View
      style={[styles.map, { backgroundColor: theme.backgroundElement }, style]}
      onLayout={handleLayout}>
      {size ? <FramedRouteMap size={size} {...props} /> : null}
    </View>
  );
}

function FramedRouteMap({
  scheme,
  origem,
  destino,
  origemNome,
  destinoNome,
  coordenadas,
  bottomInset = 0,
  size,
}: Omit<RouteMapProps, 'style'> & { scheme: ColorScheme; size: Size }) {
  const theme = useTheme();
  const mapRef = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  // Depois que a pessoa mexe no mapa, o enquadramento automático não a contraria.
  const [touched, setTouched] = useState(false);
  const hasRoute = !!coordenadas && coordenadas.length > 1;

  const framePoints = useMemo(() => {
    // A rota e as pontas: o traçado pode não passar exatamente sobre os marcadores.
    const ends = [origem, destino].filter((point): point is Coordinates => point !== null);
    return coordenadas && coordenadas.length > 0 ? [...coordenadas, ...ends] : ends;
  }, [coordenadas, origem, destino]);

  const frame = useMemo(
    () => frameFor(framePoints, { ...size, bottomInset, margin: FRAME_MARGIN }),
    [framePoints, size, bottomInset]
  );

  // Só vale na criação do mapa; depois, o efeito abaixo reposiciona.
  const [initial] = useState(frame);

  // O tamanho muda quando o cartão de baixo cresce (ex.: a rota chega) e os pontos mudam quando
  // o traçado chega. Nos dois casos o mapa vai para o enquadramento recalculado, sem animação,
  // até a pessoa tocar nele.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || touched || !map) return;
    if (frame.kind === 'camera') {
      map.animateCamera(frame.camera, { duration: 0 });
    } else {
      map.animateToRegion(frame.region, 0);
    }
  }, [ready, touched, frame]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      {...(initial.kind === 'camera'
        ? { initialCamera: { ...initial.camera, heading: 0, pitch: 0 } }
        : { initialRegion: initial.region })}
      userInterfaceStyle={scheme}
      // Mantém o logotipo e os créditos do mapa visíveis acima do que cobre a borda inferior.
      mapPadding={{ top: 0, right: 0, bottom: bottomInset, left: 0 }}
      onMapReady={() => setReady(true)}
      onTouchStart={() => setTouched(true)}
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

type Frame = { kind: 'camera'; camera: MapCamera } | { kind: 'region'; region: MapRegion };

/**
 * Android (Google Maps): câmera com centro e zoom. O react-native-maps aplica uma região
 * ajustando-a ao tamanho que o mapa nativo tem naquele instante, e o mapa nativo só assume o
 * tamanho novo um quadro depois do layout; quando o cartão de baixo crescia, a rota era
 * enquadrada no tamanho antigo e os marcadores ficavam fora da tela. Centro e zoom não dependem
 * do tamanho, e a margem interna (`mapPadding`) põe o centro no meio da área visível.
 *
 * iOS (Apple Maps, sem zoom na câmera): a região, com o centro já deslocado para cima.
 */
function frameFor(points: readonly Coordinates[], frame: MapFrame): Frame {
  return Platform.OS === 'android'
    ? { kind: 'camera', camera: cameraForFrame(points, frame) }
    : { kind: 'region', region: regionForFrame(points, frame) };
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    overflow: 'hidden',
  },
});
