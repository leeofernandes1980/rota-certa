import {
  autovaloresSimetrica,
  FATOR_MAD_NORMAL,
  indicesForaDoIntervalo,
  madEscalonado,
  media,
  mediana,
  minimosQuadrados,
  minimosQuadradosNaoNegativos,
  numeroDeCondicao,
  resolverSistema,
  somaDosQuadrados,
} from '@/lib/estatistica';

describe('mediana, média e MAD', () => {
  test('mediana com quantidade ímpar e par, sem alterar a lista', () => {
    const valores = [5, 1, 3];
    expect(mediana(valores)).toBe(3);
    expect(valores).toEqual([5, 1, 3]);
    expect(mediana([4, 1, 3, 2])).toBe(2.5);
    expect(mediana([])).toBeNull();
  });

  test('média', () => {
    expect(media([1, 2, 6])).toBe(3);
    expect(media([])).toBeNull();
  });

  test('MAD escalonado: mediana dos desvios × 1,4826', () => {
    // Desvios em torno da mediana 3: 2, 1, 0, 1, 6 → mediana 1.
    expect(madEscalonado([1, 2, 3, 4, 9])).toBeCloseTo(FATOR_MAD_NORMAL);
    expect(madEscalonado([])).toBeNull();
  });

  test('fora do intervalo: usa o piso quando o MAD é zero', () => {
    expect(indicesForaDoIntervalo([10, 10, 10, 10, 10.1], 3, 0.5)).toEqual([]);
    expect(indicesForaDoIntervalo([10, 10, 10, 10, 100], 3, 0.5)).toEqual([4]);
    expect(indicesForaDoIntervalo([], 3, 1)).toEqual([]);
  });
});

describe('sistemas e mínimos quadrados', () => {
  test('resolve um sistema 3×3 e recusa um singular', () => {
    expect(resolverSistema([[2, 1, 0], [1, 3, 1], [0, 1, 4]], [3, 5, 5])).toEqual([
      expect.closeTo(1),
      expect.closeTo(1),
      expect.closeTo(1),
    ]);
    expect(resolverSistema([[1, 2], [2, 4]], [1, 2])).toBeNull();
  });

  test('recupera uma reta exata', () => {
    const x = [1, 2, 3, 4].map((v) => [1, v]);
    const y = [1, 2, 3, 4].map((v) => 2 + 3 * v);
    const beta = minimosQuadrados(x, y);
    expect(beta?.[0]).toBeCloseTo(2);
    expect(beta?.[1]).toBeCloseTo(3);
    expect(somaDosQuadrados(x, y, beta ?? [])).toBeCloseTo(0);
  });

  test('colunas dependentes não têm solução única', () => {
    expect(minimosQuadrados([[1, 2], [2, 4], [3, 6]], [1, 2, 3])).toBeNull();
    expect(minimosQuadrados([], [])).toBeNull();
  });

  test('não negativos: com solução comum positiva, é a mesma', () => {
    const x = [1, 2, 3, 4, 5].map((v) => [1, v, v * v]);
    const y = [1, 2, 3, 4, 5].map((v) => 1 + 2 * v + 0.5 * v * v);
    const beta = minimosQuadradosNaoNegativos(x, y);
    expect(beta[0]).toBeCloseTo(1);
    expect(beta[1]).toBeCloseTo(2);
    expect(beta[2]).toBeCloseTo(0.5);
  });

  test('não negativos: zera o coeficiente que daria negativo e reajusta os outros', () => {
    // y = 10 − 1·v: sem restrição, a inclinação seria −1; com ela, sobra a constante (a média).
    const x = [1, 2, 3, 4].map((v) => [1, v]);
    const y = [9, 8, 7, 6];
    expect(minimosQuadrados(x, y)?.[1]).toBeCloseTo(-1);
    const beta = minimosQuadradosNaoNegativos(x, y);
    expect(beta[1]).toBe(0);
    expect(beta[0]).toBeCloseTo(7.5);
  });

  test('não negativos: tudo negativo dá zero', () => {
    expect(minimosQuadradosNaoNegativos([[1], [2]], [-1, -2])).toEqual([0]);
  });
});

describe('número de condição', () => {
  test('autovalores de uma matriz simétrica', () => {
    const valores = autovaloresSimetrica([[2, 1], [1, 2]]).sort((a, b) => a - b);
    expect(valores[0]).toBeCloseTo(1);
    expect(valores[1]).toBeCloseTo(3);
  });

  test('colunas ortogonais têm condição 1', () => {
    expect(numeroDeCondicao([[1, 0], [0, 1], [1, 0], [0, 1]])).toBeCloseTo(1);
  });

  test('não depende da unidade das colunas', () => {
    const x = [[1, 2, 7], [1, 5, 9], [1, 9, 30], [1, 14, 22]];
    const emMetros = x.map(([c, km, min]) => [c, km * 1000, min]);
    expect(numeroDeCondicao(emMetros)).toBeCloseTo(numeroDeCondicao(x));
  });

  test('colunas proporcionais ou nulas, ou poucas linhas: infinito', () => {
    expect(numeroDeCondicao([1, 2, 3, 4].map((v) => [1, v, 2 * v]))).toBe(Infinity);
    expect(numeroDeCondicao([[1, 0], [1, 0], [1, 0]])).toBe(Infinity);
    expect(numeroDeCondicao([[1, 2, 3]])).toBe(Infinity);
  });

  test('colunas quase proporcionais têm condição alta', () => {
    const quase = [2, 4, 6, 8, 10].map((km, i) => [1, km, 2 * km + (i % 2 === 0 ? 0.01 : -0.01)]);
    expect(numeroDeCondicao(quase)).toBeGreaterThan(1000);
  });
});
