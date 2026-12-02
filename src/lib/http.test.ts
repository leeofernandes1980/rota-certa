import { createMemoryCache, createRateLimiter, fetchWithTimeout } from '@/lib/http';

describe('createRateLimiter', () => {
  test('espera o intervalo entre chamadas seguidas e não espera depois de uma pausa', async () => {
    let time = 0;
    const sleeps: number[] = [];
    const waitForTurn = createRateLimiter(
      1000,
      () => time,
      async (ms) => {
        sleeps.push(ms);
        time += ms;
      }
    );

    await waitForTurn();
    await waitForTurn();
    expect(sleeps).toEqual([1000]);

    time += 3000;
    await waitForTurn();
    expect(sleeps).toEqual([1000]);
  });

  test('chamadas simultâneas reservam horários diferentes', async () => {
    const sleeps: number[] = [];
    const waitForTurn = createRateLimiter(
      1000,
      () => 0,
      async (ms) => {
        sleeps.push(ms);
      }
    );

    await Promise.all([waitForTurn(), waitForTurn(), waitForTurn()]);
    expect(sleeps).toEqual([1000, 2000]);
  });
});

describe('createMemoryCache', () => {
  test('guarda e devolve valores', () => {
    const cache = createMemoryCache<number>(2);
    cache.set('a', 1);
    expect(cache.get('a')).toBe(1);
    expect(cache.get('b')).toBeUndefined();
  });

  test('ao encher, descarta o mais antigo', () => {
    const cache = createMemoryCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });

  test('atualizar uma chave existente não descarta outra', () => {
    const cache = createMemoryCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('a', 10);
    expect(cache.get('a')).toBe(10);
    expect(cache.get('b')).toBe(2);
  });
});

describe('fetchWithTimeout', () => {
  const okResponse = { ok: true, status: 200 } as Response;

  test('devolve a resposta e repassa os cabeçalhos', async () => {
    const fetch = jest.fn(async (_url: string, _init: RequestInit) => okResponse);
    const outcome = await fetchWithTimeout(fetch, 'https://exemplo', { headers: { A: '1' } }, 1000);

    expect(outcome).toEqual({ ok: true, response: okResponse });
    expect(fetch.mock.calls[0][1]).toMatchObject({ headers: { A: '1' } });
    expect(fetch.mock.calls[0][1].signal).toBeDefined();
  });

  test('falha de rede vira "offline"', async () => {
    const outcome = await fetchWithTimeout(
      async () => {
        throw new TypeError('Network request failed');
      },
      'https://exemplo',
      {},
      1000
    );
    expect(outcome).toEqual({ ok: false, reason: 'offline' });
  });

  test('sem resposta a tempo vira "timeout"', async () => {
    const outcome = await fetchWithTimeout(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      'https://exemplo',
      {},
      20
    );
    expect(outcome).toEqual({ ok: false, reason: 'timeout' });
  });
});
