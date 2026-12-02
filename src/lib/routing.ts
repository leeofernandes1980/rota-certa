/**
 * Cálculo de rotas de carro e formatação de distância e tempo.
 *
 * As telas dependem só da interface `RouteProvider`. O provedor em uso fica em `routeProvider`,
 * no fim deste arquivo: para trocar o OSRM por OpenRouteService, Mapbox ou um servidor OSRM
 * próprio, basta criar outra implementação da interface e mudar essa linha.
 *
 * O servidor público do OSRM (router.project-osrm.org) é de demonstração: não tem garantia de
 * disponibilidade nem dados de trânsito. A política de uso pede User-Agent identificando o app,
 * no máximo 1 requisição por segundo e atribuição ao OpenStreetMap:
 * https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
 */

import { USER_AGENT } from '@/constants/app';
import { cleanText, type Coordinates } from '@/lib/address';
import { isValidCoordinates } from '@/lib/geo';
import {
  createMemoryCache,
  createRateLimiter,
  defaultFetch,
  fetchWithTimeout,
  type RequestOptions,
} from '@/lib/http';

export type Rota = {
  /** Distância percorrida, em metros. */
  distanciaMetros: number;
  /** Tempo estimado de carro, em segundos, sem considerar o trânsito. */
  duracaoSegundos: number;
  /** Traçado da rota, da origem ao destino. */
  coordenadas: Coordinates[];
  /** Nomes das ruas percorridas, na ordem da rota e sem repetir. */
  ruas: string[];
};

/** Provedor de rotas de carro. Lança `RoutingError` (com mensagem em português) se falhar. */
export interface RouteProvider {
  calcularRota(origem: Coordinates, destino: Coordinates): Promise<Rota>;
}

export type RoutingErrorCode =
  | 'same-place'
  | 'offline'
  | 'timeout'
  | 'not-found'
  | 'rate-limited'
  | 'server';

const ERROR_MESSAGES: Record<RoutingErrorCode, string> = {
  'same-place': 'A origem e o destino são o mesmo lugar. Escolha outro destino.',
  offline: 'Sem conexão com a internet. Verifique sua conexão e tente de novo.',
  timeout: 'O cálculo da rota demorou demais para responder. Tente de novo.',
  'not-found':
    'Não encontramos um caminho de carro entre esses dois pontos. Confira a origem e o destino.',
  'rate-limited': 'Muitos pedidos de rota em pouco tempo. Aguarde alguns segundos e tente de novo.',
  server: 'O serviço de rotas está indisponível agora. Tente de novo em instantes.',
};

export class RoutingError extends Error {
  readonly code: RoutingErrorCode;

  constructor(code: RoutingErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'RoutingError';
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// OSRM
// ---------------------------------------------------------------------------

export const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving';

const MIN_INTERVAL_MS = 1000;
const TIMEOUT_MS = 15_000;
const CACHE_LIMIT = 20;
/** 5 casas decimais ≈ 1 m: precisão de sobra para rotas e chave estável para o cache. */
const COORDINATE_DECIMALS = 5;

/** Ponto no formato do OSRM: LONGITUDE primeiro, depois latitude. */
function toOsrmPoint({ latitude, longitude }: Coordinates): string {
  return `${longitude.toFixed(COORDINATE_DECIMALS)},${latitude.toFixed(COORDINATE_DECIMALS)}`;
}

/** Monta a URL de rota de carro do OSRM, com o traçado completo em GeoJSON e os passos. */
export function buildOsrmUrl(origem: Coordinates, destino: Coordinates): string {
  return `${OSRM_ROUTE_URL}/${toOsrmPoint(origem)};${toOsrmPoint(destino)}?overview=full&geometries=geojson&steps=true`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Converte os pontos GeoJSON `[longitude, latitude]` em `{ latitude, longitude }`. */
function toCoordinates(points: unknown): Coordinates[] {
  if (!Array.isArray(points)) return [];

  const result: Coordinates[] = [];
  for (const point of points) {
    if (!Array.isArray(point)) continue;
    const [longitude, latitude] = point;
    if (!isFiniteNumber(latitude) || !isFiniteNumber(longitude)) continue;
    const coordinates = { latitude, longitude };
    if (isValidCoordinates(coordinates)) result.push(coordinates);
  }
  return result;
}

/**
 * Nomes das ruas dos passos da rota. Ficam de fora os passos sem nome e os de distância zero (a
 * chegada, que repete a última rua). Um passo pode ter mais de um nome, separados por ";".
 */
function toStreetNames(legs: unknown): string[] {
  const names = new Set<string>();
  for (const leg of Array.isArray(legs) ? legs : []) {
    if (!isRecord(leg) || !Array.isArray(leg.steps)) continue;
    for (const step of leg.steps) {
      if (!isRecord(step) || typeof step.name !== 'string') continue;
      if (!isFiniteNumber(step.distance) || step.distance <= 0) continue;
      for (const part of step.name.split(';')) {
        const name = cleanText(part);
        if (name) names.add(name);
      }
    }
  }
  return [...names];
}

/**
 * Lê a resposta do OSRM. Lança `RoutingError`: `not-found` quando não há caminho entre os
 * pontos (`NoRoute`/`NoSegment`) e `server` para respostas inesperadas.
 */
export function parseOsrmResponse(json: unknown): Rota {
  if (!isRecord(json)) throw new RoutingError('server');
  if (json.code === 'NoRoute' || json.code === 'NoSegment') throw new RoutingError('not-found');
  if (json.code !== 'Ok') throw new RoutingError('server');

  const route = Array.isArray(json.routes) ? json.routes[0] : undefined;
  if (!isRecord(route)) throw new RoutingError('not-found');

  const { distance, duration, geometry, legs } = route;
  if (!isFiniteNumber(distance) || !isFiniteNumber(duration)) throw new RoutingError('server');

  const coordenadas = toCoordinates(isRecord(geometry) ? geometry.coordinates : null);
  if (coordenadas.length < 2) throw new RoutingError('server');

  return {
    distanciaMetros: distance,
    duracaoSegundos: duration,
    coordenadas,
    // Só servem para avisos: uma resposta sem passos não invalida a rota.
    ruas: toStreetNames(legs),
  };
}

/** Opções do provedor OSRM (o tempo máximo de espera padrão é 15 s). */
export type OsrmProviderOptions = RequestOptions;

/**
 * Provedor de rotas com o OSRM: fila de 1 requisição por segundo, tempo máximo de espera e
 * cache em memória por par origem → destino (A → B e B → A são rotas diferentes).
 */
export function createOsrmProvider(options: OsrmProviderOptions = {}): RouteProvider {
  const doFetch = options.fetch ?? defaultFetch;
  const userAgent = options.userAgent ?? USER_AGENT;
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
  const waitForTurn = createRateLimiter(MIN_INTERVAL_MS, options.now, options.sleep);
  const cache = createMemoryCache<Rota>(CACHE_LIMIT);
  // O mesmo pedido feito de novo antes da resposta reaproveita a requisição em andamento.
  const pending = new Map<string, Promise<Rota>>();

  async function request(url: string): Promise<Rota> {
    await waitForTurn();

    const outcome = await fetchWithTimeout(
      doFetch,
      url,
      { headers: { 'User-Agent': userAgent, Accept: 'application/json' } },
      timeoutMs
    );
    if (!outcome.ok) throw new RoutingError(outcome.reason);
    const { response } = outcome;

    if (response.status === 429) throw new RoutingError('rate-limited');
    if (response.status >= 500) throw new RoutingError('server');

    // Nos erros, o OSRM responde 400 com um JSON que diz o motivo (ex.: `NoRoute`).
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new RoutingError('server');
    }

    const rota = parseOsrmResponse(json);
    cache.set(url, rota);
    return rota;
  }

  return {
    async calcularRota(origem, destino) {
      if (!isValidCoordinates(origem) || !isValidCoordinates(destino)) {
        throw new RoutingError('not-found');
      }

      if (toOsrmPoint(origem) === toOsrmPoint(destino)) throw new RoutingError('same-place');

      const url = buildOsrmUrl(origem, destino);
      const cached = cache.get(url);
      if (cached) return cached;

      const inFlight = pending.get(url);
      if (inFlight) return inFlight;

      const promise = request(url).finally(() => pending.delete(url));
      pending.set(url, promise);
      return promise;
    },
  };
}

/** Provedor usado pelo app. Troque aqui para usar outro serviço de rotas. */
export const routeProvider: RouteProvider = createOsrmProvider();

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

const KM_ONE_DECIMAL = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const KM_INTEGER = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/**
 * Distância para exibir: `"45 m"`, `"850 m"`, `"12,4 km"`, `"1.234 km"`.
 * Abaixo de 1 km arredonda para 10 m (ou 1 m abaixo de 100 m); até 100 km usa uma casa decimal.
 */
export function formatarDistancia(metros: number): string {
  if (!Number.isFinite(metros) || metros < 0) return '—';

  const roundedMeters = metros < 100 ? Math.round(metros) : Math.round(metros / 10) * 10;
  if (roundedMeters < 1000) return `${roundedMeters} m`;

  const km = metros / 1000;
  return Math.round(km * 10) / 10 < 100
    ? `${KM_ONE_DECIMAL.format(km)} km`
    : `${KM_INTEGER.format(km)} km`;
}

/**
 * Duração para exibir, arredondada para minutos: `"8 min"`, `"1 h"`, `"1 h 15 min"`.
 * Trajetos com menos de meio minuto aparecem como `"1 min"`.
 */
export function formatarDuracao(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 0) return '—';

  const totalMinutes = segundos > 0 ? Math.max(1, Math.round(segundos / 60)) : 0;
  if (totalMinutes < 60) return `${totalMinutes} min`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}
