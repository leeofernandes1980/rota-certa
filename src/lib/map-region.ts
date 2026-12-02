/**
 * Região do mapa que enquadra um conjunto de pontos. Lógica pura, usada para a região inicial
 * do mapa (antes do enquadramento animado) e para pontos isolados.
 */

import type { Coordinates } from '@/lib/address';

export type MapRegion = Coordinates & {
  latitudeDelta: number;
  longitudeDelta: number;
};

/** Centro de Manaus, cidade de referência do app: usado quando ainda não há pontos. */
export const DEFAULT_MAP_CENTER: Coordinates = { latitude: -3.119, longitude: -60.0217 };

/** Abertura sem pontos (~20 km), mínima (~1 km) e folga em volta dos pontos. */
const DEFAULT_DELTA = 0.2;
const MIN_DELTA = 0.01;
const MARGIN_FACTOR = 1.4;

/**
 * Região centrada nos pontos, com folga nas bordas e abertura mínima (um ponto só não vira
 * zoom máximo). Sem pontos, mostra `fallback`. Não trata rotas que cruzam o antimeridiano.
 */
export function regionForCoordinates(
  points: readonly Coordinates[],
  fallback: Coordinates = DEFAULT_MAP_CENTER
): MapRegion {
  if (points.length === 0) {
    return { ...fallback, latitudeDelta: DEFAULT_DELTA, longitudeDelta: DEFAULT_DELTA };
  }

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

  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max((maxLatitude - minLatitude) * MARGIN_FACTOR, MIN_DELTA),
    longitudeDelta: Math.max((maxLongitude - minLongitude) * MARGIN_FACTOR, MIN_DELTA),
  };
}
