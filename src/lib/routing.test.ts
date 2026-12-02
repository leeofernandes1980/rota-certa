import {
  buildOsrmUrl,
  createOsrmProvider,
  formatarDistancia,
  formatarDuracao,
  parseOsrmResponse,
  RoutingError,
  type OsrmProviderOptions,
  type RoutingErrorCode,
} from '@/lib/routing';

type FakeFetch = NonNullable<OsrmProviderOptions['fetch']>;

// Teatro Amazonas → Ponta Negra (Manaus).
const TEATRO = { latitude: -3.13021, longitude: -60.02346 };
const PONTA_NEGRA = { latitude: -3.06283, longitude: -60.10217 };

/** Resposta do OSRM no formato real (GeoJSON usa [longitude, latitude]). */
const OSRM_OK = {
  code: 'Ok',
  routes: [
    {
      distance: 12_436.7,
      duration: 1_142.3,
      geometry: {
        type: 'LineString',
        coordinates: [
          [-60.02346, -3.13021],
          [-60.05, -3.1],
          [-60.10217, -3.06283],
        ],
      },
    },
  ],
  waypoints: [],
};

/** Resposta HTTP mínima, só com o que o provedor lê. */
function fakeResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (typeof body === 'string') throw new SyntaxError('Unexpected token <');
      return body;
    },
  } as unknown as Response;
}

const okFetch = async (_url: string, _init: RequestInit) => fakeResponse(200, OSRM_OK);

async function errorCodeOf(fetch: FakeFetch): Promise<RoutingErrorCode | 'ok'> {
  try {
    await createOsrmProvider({ fetch, sleep: async () => {} }).calcularRota(TEATRO, PONTA_NEGRA);
    return 'ok';
  } catch (error) {
    if (error instanceof RoutingError) return error.code;
    throw error;
  }
}

describe('buildOsrmUrl', () => {
  test('usa a ordem longitude,latitude do OSRM', () => {
    expect(buildOsrmUrl(TEATRO, PONTA_NEGRA)).toBe(
      'https://router.project-osrm.org/route/v1/driving/' +
        '-60.02346,-3.13021;-60.10217,-3.06283?overview=full&geometries=geojson&steps=true'
    );
  });

  test('limita as coordenadas a 5 casas decimais', () => {
    const url = buildOsrmUrl(
      { latitude: -3.130214999, longitude: -60.023461234 },
      { latitude: 1, longitude: 2 }
    );
    expect(url).toContain('/-60.02346,-3.13021;2.00000,1.00000?');
  });
});

describe('parseOsrmResponse', () => {
  test('converte [longitude, latitude] em { latitude, longitude }', () => {
    const rota = parseOsrmResponse(OSRM_OK);
    expect(rota.distanciaMetros).toBe(12_436.7);
    expect(rota.duracaoSegundos).toBe(1_142.3);
    expect(rota.coordenadas).toEqual([
      { latitude: -3.13021, longitude: -60.02346 },
      { latitude: -3.1, longitude: -60.05 },
      { latitude: -3.06283, longitude: -60.10217 },
    ]);
  });

  test('lê os nomes das ruas dos passos, na ordem e sem repetir', () => {
    // Formato real: passos sem nome nas alças e a chegada com distância zero.
    const passo = (name: unknown, distance: unknown) => ({ name, distance, mode: 'driving' });
    const rota = parseOsrmResponse({
      ...OSRM_OK,
      routes: [
        {
          ...OSRM_OK.routes[0],
          legs: [
            {
              steps: [
                passo('Avenida Constantino Nery', 262),
                passo('Avenida Constantino Nery', 3_541),
                passo('Avenida Darcy Vargas', 494),
                passo('', 26),
                passo('Avenida das Torres; Rua Saporo', 80),
                passo('  ', 10),
                passo(null, 10),
                passo('Rua sem distância', 'x'),
                passo('Rua da chegada', 0),
                null,
              ],
            },
            { steps: 'x' },
            null,
            { steps: [passo('Avenida Constantino Nery', 46), passo('Rua 10 de Julho', 424)] },
          ],
        },
      ],
    });
    expect(rota.ruas).toEqual([
      'Avenida Constantino Nery',
      'Avenida Darcy Vargas',
      'Avenida das Torres',
      'Rua Saporo',
      'Rua 10 de Julho',
    ]);
  });

  test('resposta sem passos continua sendo uma rota válida', () => {
    expect(parseOsrmResponse(OSRM_OK).ruas).toEqual([]);
  });

  test('descarta pontos inválidos do traçado', () => {
    const rota = parseOsrmResponse({
      code: 'Ok',
      routes: [
        {
          distance: 10,
          duration: 5,
          geometry: { coordinates: [[-60, -3], ['x', -3], [-60], null, [200, 95], [-60.1, -3.1]] },
        },
      ],
    });
    expect(rota.coordenadas).toEqual([
      { latitude: -3, longitude: -60 },
      { latitude: -3.1, longitude: -60.1 },
    ]);
  });

  test.each([
    ['NoRoute', 'not-found'],
    ['NoSegment', 'not-found'],
    ['InvalidQuery', 'server'],
  ] as const)('código %s vira "%s"', (code, expected) => {
    expect(() => parseOsrmResponse({ code, message: 'x' })).toThrow(
      expect.objectContaining({ code: expected })
    );
  });

  test('"Ok" sem rotas vira "not-found"', () => {
    expect(() => parseOsrmResponse({ code: 'Ok', routes: [] })).toThrow(
      expect.objectContaining({ code: 'not-found' })
    );
  });

  test('resposta sem distância, sem traçado ou que não é objeto vira "server"', () => {
    for (const json of [
      { code: 'Ok', routes: [{ duration: 1, geometry: OSRM_OK.routes[0].geometry }] },
      { code: 'Ok', routes: [{ distance: 1, duration: 1 }] },
      [],
      null,
    ]) {
      expect(() => parseOsrmResponse(json)).toThrow(expect.objectContaining({ code: 'server' }));
    }
  });
});

describe('createOsrmProvider', () => {
  test('sucesso: envia o User-Agent do app e devolve a rota', async () => {
    const fetch = jest.fn(okFetch);
    const provider = createOsrmProvider({
      fetch,
      sleep: async () => {},
      userAgent: 'RotaCerta/1.0',
    });

    const rota = await provider.calcularRota(TEATRO, PONTA_NEGRA);

    expect(rota.distanciaMetros).toBe(12_436.7);
    expect(rota.coordenadas[0]).toEqual({ latitude: -3.13021, longitude: -60.02346 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(buildOsrmUrl(TEATRO, PONTA_NEGRA));
    expect(init.headers).toMatchObject({ 'User-Agent': 'RotaCerta/1.0' });
  });

  test('limite de 1 requisição por segundo', async () => {
    let time = 10_000;
    const sleeps: number[] = [];
    const provider = createOsrmProvider({
      fetch: okFetch,
      now: () => time,
      sleep: async (ms) => {
        sleeps.push(ms);
        time += ms;
      },
    });

    await provider.calcularRota(TEATRO, PONTA_NEGRA);
    await provider.calcularRota(PONTA_NEGRA, TEATRO);
    expect(sleeps).toEqual([1000]);
  });

  test('cache por par origem → destino (o sentido inverso é outra rota)', async () => {
    const fetch = jest.fn(okFetch);
    const provider = createOsrmProvider({ fetch, sleep: async () => {} });

    const first = await provider.calcularRota(TEATRO, PONTA_NEGRA);
    const again = await provider.calcularRota({ ...TEATRO }, { ...PONTA_NEGRA });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(again).toBe(first);

    await provider.calcularRota(PONTA_NEGRA, TEATRO);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('pedidos iguais simultâneos fazem uma requisição só', async () => {
    const fetch = jest.fn(okFetch);
    const provider = createOsrmProvider({ fetch, sleep: async () => {} });

    const [a, b] = await Promise.all([
      provider.calcularRota(TEATRO, PONTA_NEGRA),
      provider.calcularRota(TEATRO, PONTA_NEGRA),
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  test('erro não fica no cache: tentar de novo chama o servidor', async () => {
    const fetch = jest
      .fn<Promise<Response>, [string, RequestInit]>()
      .mockResolvedValueOnce(fakeResponse(503, 'indisponível'))
      .mockResolvedValueOnce(fakeResponse(200, OSRM_OK));
    const provider = createOsrmProvider({ fetch, sleep: async () => {} });

    await expect(provider.calcularRota(TEATRO, PONTA_NEGRA)).rejects.toMatchObject({
      code: 'server',
    });
    await expect(provider.calcularRota(TEATRO, PONTA_NEGRA)).resolves.toMatchObject({
      distanciaMetros: 12_436.7,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test('mesma origem e destino é recusado sem chamar o servidor', async () => {
    const fetch = jest.fn(okFetch);
    const provider = createOsrmProvider({ fetch, sleep: async () => {} });

    await expect(
      provider.calcularRota(TEATRO, { latitude: -3.130211, longitude: -60.023462 })
    ).rejects.toMatchObject({
      code: 'same-place',
      message: 'A origem e o destino são o mesmo lugar. Escolha outro destino.',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('coordenada inválida é recusada sem chamar o servidor', async () => {
    const fetch = jest.fn(okFetch);
    const provider = createOsrmProvider({ fetch, sleep: async () => {} });

    await expect(
      provider.calcularRota({ latitude: Number.NaN, longitude: -60 }, PONTA_NEGRA)
    ).rejects.toMatchObject({ code: 'not-found' });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('erro de rede vira "offline" com mensagem em português', async () => {
    await expect(
      createOsrmProvider({
        fetch: async () => {
          throw new TypeError('Network request failed');
        },
        sleep: async () => {},
      }).calcularRota(TEATRO, PONTA_NEGRA)
    ).rejects.toMatchObject({
      code: 'offline',
      message: 'Sem conexão com a internet. Verifique sua conexão e tente de novo.',
    });
  });

  test('rota não encontrada (HTTP 400 com NoRoute) vira "not-found"', async () => {
    const error = await createOsrmProvider({
      fetch: async () => fakeResponse(400, { code: 'NoRoute', message: 'Impossible route' }),
      sleep: async () => {},
    })
      .calcularRota(TEATRO, PONTA_NEGRA)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RoutingError);
    expect(error).toMatchObject({
      code: 'not-found',
      message:
        'Não encontramos um caminho de carro entre esses dois pontos. Confira a origem e o destino.',
    });
  });

  test.each([
    [429, 'rate-limited'],
    [500, 'server'],
    [502, 'server'],
    [503, 'server'],
  ] as const)('HTTP %d vira "%s"', async (status, code) => {
    expect(await errorCodeOf(async () => fakeResponse(status, {}))).toBe(code);
  });

  test('servidor indisponível tem mensagem em português', async () => {
    await expect(
      createOsrmProvider({
        fetch: async () => fakeResponse(503, 'indisponível'),
        sleep: async () => {},
      }).calcularRota(TEATRO, PONTA_NEGRA)
    ).rejects.toThrow('O serviço de rotas está indisponível agora. Tente de novo em instantes.');
  });

  test('resposta que não é JSON vira "server"', async () => {
    expect(await errorCodeOf(async () => fakeResponse(200, '<html>'))).toBe('server');
  });

  test('servidor que não responde a tempo vira "timeout"', async () => {
    const provider = createOsrmProvider({
      sleep: async () => {},
      timeoutMs: 20,
      fetch: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    });

    await expect(provider.calcularRota(TEATRO, PONTA_NEGRA)).rejects.toMatchObject({
      code: 'timeout',
    });
  });
});

describe('formatarDistancia', () => {
  test.each([
    [0, '0 m'],
    [45.4, '45 m'],
    [99.6, '100 m'],
    [853, '850 m'],
    [994, '990 m'],
    [995, '1,0 km'],
    [1_000, '1,0 km'],
    [1_049, '1,0 km'],
    [12_436.7, '12,4 km'],
    [99_940, '99,9 km'],
    [99_960, '100 km'],
    [1_234_400, '1.234 km'],
  ])('%d m → "%s"', (metros, esperado) => {
    expect(formatarDistancia(metros)).toBe(esperado);
  });

  test('valor inválido vira "—"', () => {
    expect(formatarDistancia(Number.NaN)).toBe('—');
    expect(formatarDistancia(-5)).toBe('—');
  });
});

describe('formatarDuracao', () => {
  test.each([
    [0, '0 min'],
    [10, '1 min'],
    [89, '1 min'],
    [480, '8 min'],
    [1_142.3, '19 min'],
    [3_569, '59 min'],
    [3_571, '1 h'],
    [3_600, '1 h'],
    [4_500, '1 h 15 min'],
    [7_260, '2 h 1 min'],
  ])('%d s → "%s"', (segundos, esperado) => {
    expect(formatarDuracao(segundos)).toBe(esperado);
  });

  test('valor inválido vira "—"', () => {
    expect(formatarDuracao(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatarDuracao(-1)).toBe('—');
  });
});
