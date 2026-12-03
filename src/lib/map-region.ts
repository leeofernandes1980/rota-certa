/**
 * Região do mapa que enquadra um conjunto de pontos. Lógica pura: as telas só passam o tamanho
 * do mapa e recebem a região pronta, sem depender do momento em que o mapa nativo faz o ajuste.
 */

import type { Coordinates } from '@/lib/address';

export type MapRegion = Coordinates & {
  latitudeDelta: number;
  longitudeDelta: number;
};

/** Tamanho do mapa, em pontos, e o que cobre a sua borda inferior. */
export type MapFrame = {
  width: number;
  height: number;
  /** Altura, em pontos, coberta por um painel sobre a borda inferior do mapa. */
  bottomInset?: number;
  /** Folga, em pontos, entre os pontos e as bordas da área visível. */
  margin?: number;
};

/** Centro de Manaus, cidade de referência do app: usado quando ainda não há pontos. */
export const DEFAULT_MAP_CENTER: Coordinates = { latitude: -3.119, longitude: -60.0217 };

/** Abertura sem pontos (~20 km) e mínima (~1 km). */
const DEFAULT_DELTA = 0.2;
const MIN_DELTA = 0.01;

/** Folga padrão entre a rota e as bordas da área visível, em pontos. */
export const DEFAULT_FRAME_MARGIN = 56;

/**
 * Região que mostra todos os pontos na parte visível de um mapa de `width` × `height` pontos,
 * cuja faixa inferior (`bottomInset`) fica sob um painel, com `margin` pontos de folga em cada
 * borda dessa área.
 *
 * - A escala é a maior entre a que cabe a largura e a que cabe a altura da área visível, então
 *   a rota nunca é cortada, seja ela norte–sul ou leste–oeste.
 * - O centro sobe metade do painel: os pontos ficam no meio da área visível, não do mapa todo.
 * - A região tem exatamente a proporção do mapa (em Mercator, a projeção dos mapas), então o
 *   ajuste do mapa nativo não precisa esticar nenhum lado.
 * - Abertura mínima: o lado mais curto da área visível mostra ao menos `MIN_DELTA` graus
 *   (~1 km), para rota curta ou pontos quase iguais não virarem zoom máximo.
 *
 * Sem pontos, mostra `fallback`. Não trata rotas que cruzam o antimeridiano.
 */
export function regionForFrame(
  points: readonly Coordinates[],
  frame: MapFrame,
  fallback: Coordinates = DEFAULT_MAP_CENTER
): MapRegion {
  const { center, scale, width, height, inset } = frameLayout(points, frame, fallback);

  // O centro da área visível fica `inset / 2` pontos acima do centro do mapa; o centro do mapa
  // fica, então, essa distância ao sul do centro dos pontos.
  const mapCenterY = center.y - (scale * inset) / 2;
  const north = latitudeFromMercatorY(mapCenterY + (scale * height) / 2);
  const south = latitudeFromMercatorY(mapCenterY - (scale * height) / 2);

  return {
    latitude: (north + south) / 2,
    longitude: center.x,
    latitudeDelta: north - south,
    longitudeDelta: scale * width,
  };
}

/** Câmera do mapa: o ponto que fica no centro e o nível de zoom (escala do Google Maps). */
export type MapCamera = {
  center: Coordinates;
  zoom: number;
};

/** Largura do mundo, em pontos, no zoom 0 do Google Maps (e de outros mapas em blocos). */
const WORLD_SIZE_AT_ZOOM_0 = 256;

/**
 * O mesmo enquadramento de `regionForFrame`, como câmera: centro dos pontos e zoom.
 *
 * Ao contrário da região, a câmera não depende do tamanho do mapa no momento em que é aplicada:
 * o mapa guarda o centro e o zoom e, se mudar de tamanho depois, continua com eles. Por isso o
 * resultado é o mesmo em qualquer ordem entre aplicar a câmera e o mapa terminar de se medir.
 *
 * O centro é o dos pontos, não o do mapa: vale para um mapa com margem interna inferior igual a
 * `bottomInset` (o `mapPadding` do react-native-maps), que põe o centro da câmera no meio da
 * área visível.
 */
export function cameraForFrame(
  points: readonly Coordinates[],
  frame: MapFrame,
  fallback: Coordinates = DEFAULT_MAP_CENTER
): MapCamera {
  const { center, scale } = frameLayout(points, frame, fallback);
  return {
    center: { latitude: latitudeFromMercatorY(center.y), longitude: center.x },
    // No zoom z o mundo (360° de longitude) tem 256 × 2^z pontos de largura.
    zoom: Math.log2(360 / (WORLD_SIZE_AT_ZOOM_0 * scale)),
  };
}

/**
 * Cálculo comum a região e câmera: centro dos pontos (longitude e Mercator) e escala, em graus
 * por ponto de tela, que faz os pontos caberem na área visível com a folga.
 */
function frameLayout(points: readonly Coordinates[], frame: MapFrame, fallback: Coordinates) {
  const width = Math.max(frame.width, 1);
  const height = Math.max(frame.height, 1);
  // O painel nunca cobre o mapa inteiro: sobra ao menos um ponto de área visível.
  const inset = clamp(frame.bottomInset ?? 0, 0, height - 1);
  const visibleHeight = height - inset;
  const margin = clamp(frame.margin ?? DEFAULT_FRAME_MARGIN, 0, Math.min(width, visibleHeight) / 2);
  // Área onde os pontos podem ficar; com mapa minúsculo, a folga vira zero, não negativa.
  const contentWidth = Math.max(width - 2 * margin, 1);
  const contentHeight = Math.max(visibleHeight - 2 * margin, 1);

  const center =
    points.length === 0
      ? { x: fallback.longitude, y: mercatorY(fallback.latitude) }
      : boxCenter(points);
  const span = points.length === 0 ? { x: 0, y: 0 } : boxSpan(boundingBox(points));

  // Graus (de longitude ou de Mercator) por ponto de tela.
  const minScale =
    (points.length === 0 ? DEFAULT_DELTA : MIN_DELTA) / Math.min(width, visibleHeight);
  const scale = Math.max(span.x / contentWidth, span.y / contentHeight, minScale);

  return { center, scale, width, height, inset };
}

/**
 * Posição de um ponto na tela, em pontos a partir do canto superior esquerdo, para um mapa de
 * `width` × `height` que mostra exatamente `region`. Serve para conferir o enquadramento.
 */
export function screenPointForCoordinate(
  region: MapRegion,
  frame: Pick<MapFrame, 'width' | 'height'>,
  point: Coordinates
): { x: number; y: number } {
  const north = mercatorY(region.latitude + region.latitudeDelta / 2);
  const south = mercatorY(region.latitude - region.latitudeDelta / 2);
  const west = region.longitude - region.longitudeDelta / 2;
  return {
    x: ((point.longitude - west) / region.longitudeDelta) * frame.width,
    y: ((north - mercatorY(point.latitude)) / (north - south)) * frame.height,
  };
}

type BoundingBox = {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
};

function boundingBox(points: readonly Coordinates[]): BoundingBox {
  let minLatitude = Infinity;
  let maxLatitude = -Infinity;
  let minLongitude = Infinity;
  let maxLongitude = -Infinity;
  for (const { latitude, longitude } of points) {
    minLatitude = Math.min(minLatitude, latitude);
    maxLatitude = Math.max(maxLatitude, latitude);
    minLongitude = Math.min(minLongitude, longitude);
    maxLongitude = Math.max(maxLongitude, longitude);
  }
  return { minLatitude, maxLatitude, minLongitude, maxLongitude };
}

/** Largura (graus de longitude) e altura (graus de Mercator) da caixa. */
function boxSpan(box: BoundingBox): { x: number; y: number } {
  return {
    x: box.maxLongitude - box.minLongitude,
    y: mercatorY(box.maxLatitude) - mercatorY(box.minLatitude),
  };
}

/** Centro da caixa dos pontos, em longitude e em Mercator. */
function boxCenter(points: readonly Coordinates[]): { x: number; y: number } {
  const box = boundingBox(points);
  return {
    x: (box.minLongitude + box.maxLongitude) / 2,
    y: (mercatorY(box.minLatitude) + mercatorY(box.maxLatitude)) / 2,
  };
}

const DEGREES = 180 / Math.PI;

/**
 * Latitude na projeção de Mercator, em "graus" (igual à latitude perto do Equador). Nos mapas a
 * longitude é linear na tela, mas a latitude não: por isso a altura é medida nesta escala.
 */
function mercatorY(latitude: number): number {
  return Math.log(Math.tan(Math.PI / 4 + latitude / DEGREES / 2)) * DEGREES;
}

function latitudeFromMercatorY(y: number): number {
  return (2 * Math.atan(Math.exp(y / DEGREES)) - Math.PI / 2) * DEGREES;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
