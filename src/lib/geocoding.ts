/**
 * Busca de endereços com o Nominatim (OpenStreetMap), seguindo a política de uso:
 * https://operations.osmfoundation.org/policies/nominatim/
 * - User-Agent identificando o app
 * - no máximo 1 requisição por segundo
 * - resultados repetidos vêm do cache, sem nova requisição
 * - a busca só acontece quando o usuário pede (nunca a cada letra digitada)
 */

import { USER_AGENT } from '@/constants/app';
import {
  cleanText,
  formatNominatimAddress,
  shortenDisplayName,
  type Coordinates,
  type NominatimAddress,
} from '@/lib/address';

export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
export const MIN_QUERY_LENGTH = 3;

const MIN_INTERVAL_MS = 1000;
const TIMEOUT_MS = 10_000;
const MAX_RESULTS = 5;
/** Meia largura, em graus, da área priorizada em volta do usuário (~33 km). */
const VIEWBOX_DELTA = 0.3;
const CACHE_LIMIT = 30;

export type AddressSearchResult = {
  id: string;
  /** Linha principal: nome do lugar, ou rua e número. */
  title: string;
  /** Linha secundária: o restante do endereço. */
  subtitle: string;
  /** Endereço completo para salvar. */
  address: string;
  /** Nome do lugar (ex.: "Teatro Amazonas"), quando o resultado não é só uma rua. */
  placeName: string | null;
  latitude: number;
  longitude: number;
};

export type GeocodingErrorCode = 'too-short' | 'offline' | 'timeout' | 'rate-limited' | 'server';

const ERROR_MESSAGES: Record<GeocodingErrorCode, string> = {
  'too-short': `Digite pelo menos ${MIN_QUERY_LENGTH} letras para buscar.`,
  offline: 'Sem conexão com a internet. Verifique sua conexão e tente de novo.',
  timeout: 'A busca demorou demais para responder. Tente de novo.',
  'rate-limited': 'Muitas buscas em pouco tempo. Aguarde alguns segundos e tente de novo.',
  server: 'O serviço de busca de endereços está indisponível agora. Tente de novo em instantes.',
};

export class GeocodingError extends Error {
  readonly code: GeocodingErrorCode;

  constructor(code: GeocodingErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'GeocodingError';
    this.code = code;
  }
}

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Monta a URL de busca. Com `near`, prioriza (sem restringir) resultados perto do usuário. */
export function buildSearchUrl(query: string, near?: Coordinates | null): string {
  const params: [string, string][] = [
    ['q', query],
    ['format', 'jsonv2'],
    ['addressdetails', '1'],
    ['countrycodes', 'br'],
    ['accept-language', 'pt-BR'],
    ['limit', String(MAX_RESULTS)],
  ];

  if (near) {
    // Arredonda (~1 km) para buscas iguais caírem no cache mesmo com pequenas variações do GPS.
    const latitude = roundCoordinate(near.latitude);
    const longitude = roundCoordinate(near.longitude);
    const viewbox = [
      longitude - VIEWBOX_DELTA,
      latitude + VIEWBOX_DELTA,
      longitude + VIEWBOX_DELTA,
      latitude - VIEWBOX_DELTA,
    ]
      .map((value) => value.toFixed(2))
      .join(',');
    params.push(['viewbox', viewbox]);
  }

  const queryString = params
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${NOMINATIM_SEARCH_URL}?${queryString}`;
}

type NominatimPlace = {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
};

function toSearchResult(place: NominatimPlace): AddressSearchResult | null {
  const latitude = Number(place.lat);
  const longitude = Number(place.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const address =
    cleanText(place.address ? formatNominatimAddress(place.address) : null) ??
    cleanText(shortenDisplayName(place.display_name ?? ''));
  if (!address) return null;

  const name = cleanText(place.name);
  const placeName = name && name !== cleanText(place.address?.road) ? name : null;

  let title: string;
  let subtitle: string;
  if (placeName) {
    title = placeName;
    subtitle = address;
  } else {
    const separator = address.indexOf(' - ');
    title = separator === -1 ? address : address.slice(0, separator);
    subtitle = separator === -1 ? '' : address.slice(separator + 3);
  }

  return {
    id: String(place.place_id ?? `${latitude},${longitude}`),
    title,
    subtitle,
    address,
    placeName,
    latitude,
    longitude,
  };
}

/** Converte a resposta do Nominatim em resultados, descartando inválidos e repetidos. */
export function parseSearchResponse(json: unknown): AddressSearchResult[] {
  if (!Array.isArray(json)) return [];

  const seen = new Set<string>();
  const results: AddressSearchResult[] = [];
  for (const item of json) {
    if (typeof item !== 'object' || item === null) continue;
    const result = toSearchResult(item as NominatimPlace);
    if (!result) continue;
    const key = `${result.title}|${result.subtitle}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(result);
  }
  return results;
}

export type GeocoderOptions = {
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  userAgent?: string;
  /** Tempo máximo de espera pela resposta (padrão: 10 s). */
  timeoutMs?: number;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Cria um buscador com fila de 1 requisição por segundo e cache em memória. */
export function createGeocoder(options: GeocoderOptions = {}) {
  const doFetch = options.fetch ?? ((url: string, init: RequestInit) => fetch(url, init));
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const userAgent = options.userAgent ?? USER_AGENT;
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;

  const cache = new Map<string, AddressSearchResult[]>();
  let nextSlot = 0;

  /** Reserva o próximo horário livre (1 por segundo), mesmo com buscas simultâneas. */
  async function waitForTurn() {
    const current = now();
    const start = Math.max(current, nextSlot);
    nextSlot = start + MIN_INTERVAL_MS;
    if (start > current) await sleep(start - current);
  }

  function remember(url: string, results: AddressSearchResult[]) {
    if (cache.size >= CACHE_LIMIT) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(url, results);
  }

  async function search(query: string, near?: Coordinates | null): Promise<AddressSearchResult[]> {
    const text = query.replace(/\s+/g, ' ').trim();
    if (text.length < MIN_QUERY_LENGTH) throw new GeocodingError('too-short');

    const url = buildSearchUrl(text, near);
    const cached = cache.get(url);
    if (cached) return cached;

    await waitForTurn();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await doFetch(url, {
        headers: { 'User-Agent': userAgent, Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch {
      throw new GeocodingError(controller.signal.aborted ? 'timeout' : 'offline');
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 429) throw new GeocodingError('rate-limited');
    if (!response.ok) throw new GeocodingError('server');

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new GeocodingError('server');
    }

    const results = parseSearchResponse(json);
    remember(url, results);
    return results;
  }

  return { search };
}

const geocoder = createGeocoder();

/** Busca endereços no Brasil (até 5), priorizando os próximos de `near` quando informado. */
export const searchAddress = geocoder.search;
