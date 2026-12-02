import { distanciaEmMetros, isValidCoordinates } from '@/lib/geo';

describe('distanciaEmMetros', () => {
  test('mesmo ponto: zero', () => {
    const ponto = { latitude: -3.13, longitude: -60.02 };
    expect(distanciaEmMetros(ponto, ponto)).toBe(0);
  });

  test('1 grau de latitude ≈ 111,2 km; no equador, 1 grau de longitude também', () => {
    expect(
      distanciaEmMetros({ latitude: -3, longitude: -60 }, { latitude: -4, longitude: -60 })
    ).toBeCloseTo(111_195, -1);
    expect(
      distanciaEmMetros({ latitude: 0, longitude: -60 }, { latitude: 0, longitude: -61 })
    ).toBeCloseTo(111_195, -1);
  });

  test('é simétrica e aguenta pontos opostos do planeta', () => {
    const a = { latitude: -3.1228534, longitude: -60.02667 };
    const b = { latitude: -3.0943356, longitude: -60.0225154 };
    expect(distanciaEmMetros(a, b)).toBe(distanciaEmMetros(b, a));
    expect(
      distanciaEmMetros({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 180 })
    ).toBeCloseTo(Math.PI * 6_371_000, 0);
  });
});

describe('isValidCoordinates', () => {
  test.each([
    [{ latitude: -3.13, longitude: -60.02 }, true],
    [{ latitude: 90, longitude: -180 }, true],
    [{ latitude: 90.1, longitude: 0 }, false],
    [{ latitude: 0, longitude: 181 }, false],
    [{ latitude: Number.NaN, longitude: 0 }, false],
    [{ latitude: 0, longitude: Number.POSITIVE_INFINITY }, false],
  ])('%p → %p', (ponto, valido) => {
    expect(isValidCoordinates(ponto)).toBe(valido);
  });
});
