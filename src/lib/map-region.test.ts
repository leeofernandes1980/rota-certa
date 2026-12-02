import { DEFAULT_MAP_CENTER, regionForCoordinates } from '@/lib/map-region';

describe('regionForCoordinates', () => {
  test('sem pontos, mostra o centro padrão (Manaus)', () => {
    expect(regionForCoordinates([])).toEqual({
      ...DEFAULT_MAP_CENTER,
      latitudeDelta: 0.2,
      longitudeDelta: 0.2,
    });
  });

  test('sem pontos, aceita outro centro', () => {
    expect(regionForCoordinates([], { latitude: -23.55, longitude: -46.63 })).toMatchObject({
      latitude: -23.55,
      longitude: -46.63,
    });
  });

  test('centraliza nos pontos e dá folga de 40% nas bordas', () => {
    const region = regionForCoordinates([
      { latitude: -3.1, longitude: -60.1 },
      { latitude: -3.0, longitude: -60.0 },
      { latitude: -3.05, longitude: -60.08 },
    ]);
    expect(region.latitude).toBeCloseTo(-3.05);
    expect(region.longitude).toBeCloseTo(-60.05);
    expect(region.latitudeDelta).toBeCloseTo(0.14);
    expect(region.longitudeDelta).toBeCloseTo(0.14);
  });

  test('um ponto só tem abertura mínima, sem zoom máximo', () => {
    expect(regionForCoordinates([{ latitude: -3.1, longitude: -60 }])).toEqual({
      latitude: -3.1,
      longitude: -60,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  });
});
