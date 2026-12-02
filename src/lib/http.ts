/**
 * Proteções comuns às APIs públicas e gratuitas usadas pelo app (Nominatim e OSRM):
 * fila com intervalo mínimo entre requisições, tempo máximo de espera e cache em memória.
 */

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** Opções aceitas pelos clientes de API (substituíveis nos testes). */
export type RequestOptions = {
  fetch?: FetchFn;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  userAgent?: string;
  /** Tempo máximo de espera pela resposta, em milissegundos. */
  timeoutMs?: number;
};

export const defaultFetch: FetchFn = (url, init) => fetch(url, init);

export const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Fila de "uma requisição a cada `intervalMs`". Cada chamada reserva o próximo horário livre,
 * então chamadas simultâneas também respeitam o intervalo.
 */
export function createRateLimiter(
  intervalMs: number,
  now: () => number = Date.now,
  sleep: (ms: number) => Promise<void> = defaultSleep
): () => Promise<void> {
  let nextSlot = 0;

  return async function waitForTurn() {
    const current = now();
    const start = Math.max(current, nextSlot);
    nextSlot = start + intervalMs;
    if (start > current) await sleep(start - current);
  };
}

/** Cache em memória com limite de itens; quando enche, descarta o mais antigo. */
export function createMemoryCache<T>(limit: number) {
  const entries = new Map<string, T>();

  return {
    get(key: string): T | undefined {
      return entries.get(key);
    },
    set(key: string, value: T) {
      if (!entries.has(key) && entries.size >= limit) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(key, value);
    },
  };
}

export type FetchOutcome =
  | { ok: true; response: Response }
  | { ok: false; reason: 'offline' | 'timeout' };

/**
 * Faz a requisição com tempo máximo de espera. Não lança erro: se não houver resposta, diz se
 * foi por demora (`timeout`) ou por falha de rede (`offline`).
 */
export async function fetchWithTimeout(
  doFetch: FetchFn,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<FetchOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await doFetch(url, { ...init, signal: controller.signal });
    return { ok: true, response };
  } catch {
    return { ok: false, reason: controller.signal.aborted ? 'timeout' : 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
