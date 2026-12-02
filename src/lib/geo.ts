/** Contas com coordenadas. Lógica pura. */

import type { Coordinates } from '@/lib/address';

/** Origem e destino de uma viagem. */
export type Trajeto = {
  origem: Coordinates;
  destino: Coordinates;
};

const RAIO_DA_TERRA_METROS = 6_371_000;

export function isValidCoordinates({ latitude, longitude }: Coordinates): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

function radianos(graus: number): number {
  return (graus * Math.PI) / 180;
}

/** Distância em linha reta entre dois pontos (fórmula de haversine), em metros. */
export function distanciaEmMetros(a: Coordinates, b: Coordinates): number {
  const deltaLatitude = radianos(b.latitude - a.latitude);
  const deltaLongitude = radianos(b.longitude - a.longitude);
  const h =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(radianos(a.latitude)) *
      Math.cos(radianos(b.latitude)) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 2 * RAIO_DA_TERRA_METROS * Math.asin(Math.min(1, Math.sqrt(h)));
}
