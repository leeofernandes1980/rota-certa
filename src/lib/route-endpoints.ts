/**
 * Origem e destino escolhidos na tela inicial e a passagem deles para a tela da rota.
 * Lógica pura (sem React nem acesso à localização do aparelho).
 */

import { formatCoordinates, type Coordinates } from '@/lib/address';
import { isValidCoordinates, type Trajeto } from '@/lib/geo';
import type { Place, PlaceType } from '@/lib/places';

export const CURRENT_LOCATION_LABEL = 'Minha localização';

/**
 * Ponto escolhido na tela inicial. Locais salvos guardam só o id, para refletir edições e
 * exclusões feitas depois da escolha.
 */
export type Endpoint =
  | { tipo: 'atual' }
  | { tipo: 'local'; localId: number }
  | { tipo: 'endereco'; nome: string; endereco: string; latitude: number; longitude: number };

export type EndpointInfo = {
  nome: string;
  /** Endereço por extenso; `null` em "Minha localização", que só é descoberta na hora. */
  endereco: string | null;
  coordenadas: Coordinates | null;
  /** Tipo do local salvo (para o ícone); `null` se não for um local salvo. */
  localTipo: PlaceType | null;
};

/** Dados para exibir o ponto, ou `null` se ele era um local salvo que não existe mais. */
export function describeEndpoint(endpoint: Endpoint, places: readonly Place[]): EndpointInfo | null {
  switch (endpoint.tipo) {
    case 'atual':
      return { nome: CURRENT_LOCATION_LABEL, endereco: null, coordenadas: null, localTipo: null };
    case 'local': {
      const place = places.find((item) => item.id === endpoint.localId);
      if (!place) return null;
      return {
        nome: place.nome,
        endereco: place.endereco,
        coordenadas: { latitude: place.latitude, longitude: place.longitude },
        localTipo: place.tipo,
      };
    }
    case 'endereco':
      return {
        nome: endpoint.nome,
        endereco: endpoint.endereco,
        coordenadas: { latitude: endpoint.latitude, longitude: endpoint.longitude },
        localTipo: null,
      };
  }
}

/** O ponto escolhido, se ainda existir; `null` se não houver escolha ou o local foi excluído. */
export function availableEndpoint(
  endpoint: Endpoint | null,
  places: readonly Place[]
): Endpoint | null {
  return endpoint && describeEndpoint(endpoint, places) ? endpoint : null;
}

/**
 * Origem padrão: a localização atual. Se a permissão de localização foi negada, o primeiro
 * local salvo (ou nenhum, se não houver locais).
 */
export function getDefaultOrigin(places: readonly Place[], locationDenied: boolean): Endpoint | null {
  if (!locationDenied) return { tipo: 'atual' };
  const first = places[0];
  return first ? { tipo: 'local', localId: first.id } : null;
}

/** ~1 m: pontos mais próximos que isso são o mesmo lugar. */
function sameCoordinates(a: Coordinates, b: Coordinates): boolean {
  return (
    a.latitude.toFixed(5) === b.latitude.toFixed(5) &&
    a.longitude.toFixed(5) === b.longitude.toFixed(5)
  );
}

/**
 * Se os dois pontos são o mesmo lugar: ambos "Minha localização", o mesmo local salvo ou as
 * mesmas coordenadas. "Minha localização" só é comparável com ela mesma.
 */
export function isSameEndpoint(a: Endpoint, b: Endpoint, places: readonly Place[]): boolean {
  if (a.tipo === 'atual' || b.tipo === 'atual') return a.tipo === b.tipo;
  if (a.tipo === 'local' && b.tipo === 'local' && a.localId === b.localId) return true;

  const coordinatesA = describeEndpoint(a, places)?.coordenadas;
  const coordinatesB = describeEndpoint(b, places)?.coordenadas;
  return !!coordinatesA && !!coordinatesB && sameCoordinates(coordinatesA, coordinatesB);
}

// ---------------------------------------------------------------------------
// Parâmetros da tela de rota
// ---------------------------------------------------------------------------

/** Ponto como a tela da rota recebe: a localização atual (obtida lá) ou um ponto fixo. */
export type RouteTarget =
  | { tipo: 'atual' }
  | {
      tipo: 'ponto';
      nome: string;
      /** Endereço por extenso, para os apps de corrida; `null` se não for conhecido. */
      endereco: string | null;
      latitude: number;
      longitude: number;
    };

/**
 * Parâmetros da tela `/rota`: `origem`/`destino` valem `"atual"` ou `"latitude,longitude"`; os
 * endereços ficam vazios quando não são conhecidos.
 */
export type RouteParams = {
  origem: string;
  origemNome: string;
  origemEndereco: string;
  destino: string;
  destinoNome: string;
  destinoEndereco: string;
};

const CURRENT_PARAM = 'atual';

function coordinatesToParam({ latitude, longitude }: Coordinates): string {
  return `${latitude},${longitude}`;
}

function toParam(endpoint: Endpoint, info: EndpointInfo): string {
  if (endpoint.tipo === 'atual' || !info.coordenadas) return CURRENT_PARAM;
  return coordinatesToParam(info.coordenadas);
}

/** Monta os parâmetros da tela da rota, ou `null` se algum ponto não existir mais. */
export function buildRouteParams(
  origem: Endpoint,
  destino: Endpoint,
  places: readonly Place[]
): RouteParams | null {
  const origemInfo = describeEndpoint(origem, places);
  const destinoInfo = describeEndpoint(destino, places);
  if (!origemInfo || !destinoInfo) return null;

  return {
    origem: toParam(origem, origemInfo),
    origemNome: origemInfo.nome,
    origemEndereco: origemInfo.endereco ?? '',
    destino: toParam(destino, destinoInfo),
    destinoNome: destinoInfo.nome,
    destinoEndereco: destinoInfo.endereco ?? '',
  };
}

/** Texto de um parâmetro sem espaços repetidos; `null` se vazio. */
function cleanText(text: string | undefined): string | null {
  return text?.replace(/\s+/g, ' ').trim() || null;
}

function parseNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text);
}

/** Lê "latitude,longitude". `null` se o valor for inválido. */
function parseCoordinates(value: string | undefined): Coordinates | null {
  const parts = value?.split(',') ?? [];
  if (parts.length !== 2) return null;
  const coordinates = { latitude: parseNumber(parts[0]), longitude: parseNumber(parts[1]) };
  return isValidCoordinates(coordinates) ? coordinates : null;
}

/** Lê um ponto dos parâmetros da tela da rota. `null` se o valor for inválido. */
export function parseRouteTarget(
  value: string | undefined,
  nome: string | undefined,
  endereco?: string
): RouteTarget | null {
  if (value === CURRENT_PARAM) return { tipo: 'atual' };
  const coordinates = parseCoordinates(value);
  if (!coordinates) return null;

  return {
    tipo: 'ponto',
    nome: cleanText(nome) ?? formatCoordinates(coordinates),
    endereco: cleanText(endereco),
    ...coordinates,
  };
}

/** Endereço do ponto, ou `null` em "Minha localização" e quando não é conhecido. */
export function routeTargetAddress(target: RouteTarget): string | null {
  return target.tipo === 'atual' ? null : target.endereco;
}

/** Nome do ponto para exibir na tela da rota. */
export function routeTargetName(target: RouteTarget): string {
  return target.tipo === 'atual' ? CURRENT_LOCATION_LABEL : target.nome;
}

// ---------------------------------------------------------------------------
// Parâmetros da tela Comparar
// ---------------------------------------------------------------------------

/** Rota que a tela Comparar recebe: os pontos, a distância e a duração sem trânsito. */
export type ComparisonRoute = {
  origemNome: string;
  destinoNome: string;
  /** A origem é "Minha localização" (o app de corrida pode descobrir sozinho). */
  origemAtual: boolean;
  /** Endereços por extenso, para os apps de corrida; `null` se não forem conhecidos. */
  origemEndereco: string | null;
  destinoEndereco: string | null;
  distanciaMetros: number;
  duracaoSegundos: number;
  /**
   * Coordenadas da origem e do destino, ou `null` se não vieram. Servem só para esta comparação:
   * as viagens registradas guardam os nomes, nunca as coordenadas.
   */
  trajeto: Trajeto | null;
  /** Ids dos corredores críticos por onde a rota passa. */
  corredores: string[];
};

/** Parâmetros da aba `/comparar` (tudo em texto, como na URL). */
export type ComparisonParams = {
  origemNome: string;
  destinoNome: string;
  /** `"1"` se a origem é "Minha localização"; vazio se não. */
  origemAtual: string;
  /** Endereços, ou vazio. */
  origemEndereco: string;
  destinoEndereco: string;
  distancia: string;
  duracao: string;
  /** "latitude,longitude", ou vazio se a coordenada não for conhecida. */
  origem: string;
  destino: string;
  /** Ids separados por vírgula, ou vazio. */
  corredores: string;
};

export function buildComparisonParams(route: ComparisonRoute): ComparisonParams {
  return {
    origemNome: route.origemNome,
    destinoNome: route.destinoNome,
    origemAtual: route.origemAtual ? '1' : '',
    origemEndereco: route.origemEndereco ?? '',
    destinoEndereco: route.destinoEndereco ?? '',
    distancia: String(Math.round(route.distanciaMetros)),
    duracao: String(Math.round(route.duracaoSegundos)),
    // Vazio (em vez de ausente) para não sobrar o valor da comparação anterior na mesma aba.
    origem: route.trajeto ? coordinatesToParam(route.trajeto.origem) : '',
    destino: route.trajeto ? coordinatesToParam(route.trajeto.destino) : '',
    corredores: route.corredores.join(','),
  };
}

function parseNonNegative(text: string | undefined): number | null {
  if (!text) return null;
  const value = parseNumber(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Parâmetros do modal "Registrar viagem": a rota comparada e o horário de partida usado. */
export type RegisterTripParams = ComparisonParams & { partida: string };

/**
 * Todas as chaves que `buildComparisonParams` escreve. O tipo obriga a listar cada campo de
 * `ComparisonParams`: um campo novo que a tela esquecesse de ler (como já aconteceu com os
 * endereços) não compila.
 */
const COMPARISON_PARAM_KEYS: Record<keyof ComparisonParams, true> = {
  origemNome: true,
  destinoNome: true,
  origemAtual: true,
  origemEndereco: true,
  destinoEndereco: true,
  distancia: true,
  duracao: true,
  origem: true,
  destino: true,
  corredores: true,
};

const REGISTER_TRIP_PARAM_KEYS: Record<keyof RegisterTripParams, true> = {
  ...COMPARISON_PARAM_KEYS,
  partida: true,
};

/** Parâmetros da URL como o Expo Router entrega: texto, lista (chave repetida) ou ausente. */
export type RawParams = Readonly<Record<string, string | string[] | undefined>>;

function pickParams<K extends string>(raw: RawParams, keys: Record<K, true>): Partial<Record<K, string>> {
  const result: Partial<Record<K, string>> = {};
  for (const key of Object.keys(keys) as K[]) {
    const value = raw[key];
    const text = Array.isArray(value) ? value[0] : value;
    if (typeof text === 'string') result[key] = text;
  }
  return result;
}

/** Só os parâmetros da Comparar, todos eles, prontos para `parseComparisonParams`. */
export function readComparisonParams(raw: RawParams): Partial<ComparisonParams> {
  return pickParams(raw, COMPARISON_PARAM_KEYS);
}

/** Só os parâmetros do registro de viagem, prontos para `parseRegisterTripParams`. */
export function readRegisterTripParams(raw: RawParams): Partial<RegisterTripParams> {
  return pickParams(raw, REGISTER_TRIP_PARAM_KEYS);
}

export function buildRegisterTripParams(
  route: ComparisonRoute,
  partidaMinutos: number
): RegisterTripParams {
  return { ...buildComparisonParams(route), partida: String(Math.round(partidaMinutos)) };
}

/** Lê os parâmetros do registro: a rota e a partida (minutos do dia), ou `null` se inválidos. */
export function parseRegisterTripParams(
  params: Partial<Record<keyof RegisterTripParams, string>>
): { rota: ComparisonRoute; partidaMinutos: number } | null {
  const rota = parseComparisonParams(params);
  const partidaMinutos = parseNonNegative(params.partida);
  if (!rota || partidaMinutos === null || !Number.isInteger(partidaMinutos) || partidaMinutos >= 1440) {
    return null;
  }
  return { rota, partidaMinutos };
}

/** Lê a rota dos parâmetros da aba Comparar, ou `null` se não houver rota (ou for inválida). */
export function parseComparisonParams(
  params: Partial<Record<keyof ComparisonParams, string>>
): ComparisonRoute | null {
  const distanciaMetros = parseNonNegative(params.distancia);
  const duracaoSegundos = parseNonNegative(params.duracao);
  if (distanciaMetros === null || duracaoSegundos === null) return null;

  const origem = parseCoordinates(params.origem);
  const destino = parseCoordinates(params.destino);
  return {
    origemNome: cleanText(params.origemNome) ?? 'Origem',
    destinoNome: cleanText(params.destinoNome) ?? 'Destino',
    origemAtual: params.origemAtual === '1',
    origemEndereco: cleanText(params.origemEndereco),
    destinoEndereco: cleanText(params.destinoEndereco),
    distanciaMetros,
    duracaoSegundos,
    trajeto: origem && destino ? { origem, destino } : null,
    corredores: params.corredores?.split(',').filter(Boolean) ?? [],
  };
}
