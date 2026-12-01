import {
  buildSearchUrl,
  createGeocoder,
  GeocodingError,
  parseSearchResponse,
  type GeocoderOptions,
  type GeocodingErrorCode,
} from '@/lib/geocoding';

type FakeFetch = NonNullable<GeocoderOptions['fetch']>;

const noResults = async (_url: string, _init: RequestInit) => fakeResponse(200, []);

/** Resposta HTTP mínima, só com o que o geocoder lê. */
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

/** Relógio controlado: `sleep` avança o tempo na hora e registra quanto esperou. */
function fakeClock() {
  let time = 10_000;
  const sleeps: number[] = [];
  return {
    now: () => time,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      time += ms;
    },
    advance: (ms: number) => {
      time += ms;
    },
    sleeps,
  };
}

async function errorCodeOf(fetch: FakeFetch): Promise<GeocodingErrorCode | 'ok'> {
  try {
    await createGeocoder({ fetch, sleep: async () => {} }).search('Rua Um');
    return 'ok';
  } catch (error) {
    if (error instanceof GeocodingError) return error.code;
    throw error;
  }
}

describe('buildSearchUrl', () => {
  test('usa os parâmetros pedidos pela busca', () => {
    const url = buildSearchUrl('Teatro Amazonas');
    expect(url.startsWith('https://nominatim.openstreetmap.org/search?q=Teatro%20Amazonas&')).toBe(
      true
    );
    for (const part of [
      'format=jsonv2',
      'addressdetails=1',
      'countrycodes=br',
      'accept-language=pt-BR',
      'limit=5',
    ]) {
      expect(url).toContain(part);
    }
    expect(url).not.toContain('viewbox');
  });

  test('prioriza a região do usuário com viewbox (arredondado, para o cache)', () => {
    const url = buildSearchUrl('Teatro Amazonas', { latitude: -3.1303, longitude: -60.0234 });
    expect(url).toContain('viewbox=-60.32%2C-2.83%2C-59.72%2C-3.43');
  });
});

describe('parseSearchResponse', () => {
  const results = parseSearchResponse([
    {
      place_id: 1,
      lat: '-3.13',
      lon: '-60.02',
      name: 'Teatro Amazonas',
      address: { road: 'Rua 10 de Julho', suburb: 'Centro', city: 'Manaus', state: 'Amazonas' },
    },
    {
      place_id: 2,
      lat: '-3.10',
      lon: '-60.01',
      name: 'Avenida Djalma Batista',
      address: { road: 'Avenida Djalma Batista', suburb: 'Chapada', city: 'Manaus', state: 'Amazonas' },
    },
    {
      place_id: 3,
      lat: '-3.11',
      lon: '-60.00',
      name: 'Avenida Djalma Batista',
      address: { road: 'Avenida Djalma Batista', suburb: 'Chapada', city: 'Manaus', state: 'Amazonas' },
    },
    { place_id: 4, lat: 'abc', lon: '-60' },
    null,
    { place_id: 5, lat: '-3', lon: '-60', display_name: 'Algum Lugar, Bairro, Manaus, Amazonas, Brasil' },
  ]);

  test('descarta inválidos e repetidos', () => {
    expect(results.map((r) => r.id)).toEqual(['1', '2', '5']);
  });

  test('lugar com nome: nome no título e endereço embaixo', () => {
    expect(results[0]).toMatchObject({
      title: 'Teatro Amazonas',
      subtitle: 'Rua 10 de Julho - Centro, Manaus - AM',
      placeName: 'Teatro Amazonas',
      latitude: -3.13,
      longitude: -60.02,
    });
  });

  test('rua: rua no título e bairro/cidade embaixo', () => {
    expect(results[1]).toMatchObject({
      title: 'Avenida Djalma Batista',
      subtitle: 'Chapada, Manaus - AM',
      placeName: null,
    });
  });

  test('sem detalhes de endereço, usa o display_name encurtado', () => {
    expect(results[2].address).toBe('Algum Lugar, Bairro, Manaus');
  });

  test('resposta que não é lista vira lista vazia', () => {
    expect(parseSearchResponse({ error: 'x' })).toEqual([]);
  });
});

describe('createGeocoder', () => {
  test('sucesso: envia o User-Agent e devolve os resultados', async () => {
    const fetch = jest.fn(async (_url: string, _init: RequestInit) =>
      fakeResponse(200, [{ place_id: 7, lat: '-3', lon: '-60', display_name: 'Lugar, Manaus' }])
    );
    const geocoder = createGeocoder({ fetch, sleep: async () => {}, userAgent: 'RotaCerta/1.0' });

    const results = await geocoder.search('Rua Um');

    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Lugar, Manaus');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('q=Rua%20Um');
    expect(init.headers).toMatchObject({ 'User-Agent': 'RotaCerta/1.0' });
  });

  test('sem resultado: devolve lista vazia', async () => {
    const geocoder = createGeocoder({ fetch: noResults, sleep: async () => {} });
    await expect(geocoder.search('Rua que não existe')).resolves.toEqual([]);
  });

  test('limite de 1 requisição por segundo', async () => {
    const clock = fakeClock();
    const geocoder = createGeocoder({
      now: clock.now,
      sleep: clock.sleep,
      fetch: noResults,
    });

    await geocoder.search('Rua Um');
    await geocoder.search('Rua Dois');
    expect(clock.sleeps).toEqual([1000]);

    clock.advance(5000);
    await geocoder.search('Rua Três');
    expect(clock.sleeps).toEqual([1000]);
  });

  test('buscas simultâneas também respeitam 1 por segundo', async () => {
    // Relógio parado: as três buscas começam no mesmo instante e cada uma reserva o próximo
    // horário livre (agora, +1 s, +2 s).
    const sleeps: number[] = [];
    const geocoder = createGeocoder({
      now: () => 10_000,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetch: noResults,
    });

    await Promise.all([
      geocoder.search('Rua Um'),
      geocoder.search('Rua Dois'),
      geocoder.search('Rua Três'),
    ]);
    expect(sleeps).toEqual([1000, 2000]);
  });

  test('cache: a mesma busca não chama o servidor de novo', async () => {
    const fetch = jest.fn(async (_url: string, _init: RequestInit) =>
      fakeResponse(200, [{ place_id: 1, lat: '-3', lon: '-60', display_name: 'Lugar' }])
    );
    const geocoder = createGeocoder({ fetch, sleep: async () => {} });

    const first = await geocoder.search('Rua Um');
    const again = await geocoder.search('  Rua   Um ');

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(again).toEqual(first);
  });

  test('busca curta é recusada sem chamar o servidor', async () => {
    const fetch = jest.fn(noResults);
    const geocoder = createGeocoder({ fetch, sleep: async () => {} });

    await expect(geocoder.search('ab')).rejects.toMatchObject({ code: 'too-short' });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('erro de rede vira "offline" com mensagem em português', async () => {
    await expect(
      createGeocoder({
        fetch: async () => {
          throw new TypeError('Network request failed');
        },
        sleep: async () => {},
      }).search('Rua Um')
    ).rejects.toMatchObject({
      code: 'offline',
      message: 'Sem conexão com a internet. Verifique sua conexão e tente de novo.',
    });
  });

  test.each([
    [429, 'rate-limited'],
    [500, 'server'],
    [503, 'server'],
  ] as const)('HTTP %d vira "%s"', async (status, code) => {
    expect(await errorCodeOf(async () => fakeResponse(status, []))).toBe(code);
  });

  test('resposta que não é JSON vira "server"', async () => {
    expect(await errorCodeOf(async () => fakeResponse(200, '<html>'))).toBe('server');
  });

  test('servidor que não responde a tempo vira "timeout"', async () => {
    const geocoder = createGeocoder({
      sleep: async () => {},
      timeoutMs: 20,
      fetch: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    });

    await expect(geocoder.search('Rua Um')).rejects.toMatchObject({ code: 'timeout' });
  });
});
