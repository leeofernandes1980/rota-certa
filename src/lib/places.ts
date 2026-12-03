/**
 * Locais salvos: tipos, rótulos, normalização e validação. Lógica pura (sem React nem banco).
 */

export const PLACE_TYPES = ['casa', 'trabalho', 'outro'] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export const PLACE_TYPE_LABELS: Record<PlaceType, string> = {
  casa: 'Casa',
  trabalho: 'Trabalho',
  outro: 'Outro',
};

export const PLACE_NAME_MAX_LENGTH = 40;

export type Place = {
  id: number;
  nome: string;
  tipo: PlaceType;
  endereco: string;
  latitude: number;
  longitude: number;
  /** Local de demonstração, que "Apagar dados de exemplo" remove. */
  exemplo: boolean;
  /** Data ISO 8601 (UTC). */
  criadoEm: string;
  /** Data ISO 8601 (UTC). */
  atualizadoEm: string;
};

/** Dados que o usuário informa para criar ou editar um local. */
export type PlaceInput = Pick<Place, 'nome' | 'tipo' | 'endereco' | 'latitude' | 'longitude'>;

export type PlaceInputErrors = Partial<Record<'nome' | 'tipo' | 'endereco', string>>;

export function isPlaceType(value: unknown): value is PlaceType {
  return typeof value === 'string' && (PLACE_TYPES as readonly string[]).includes(value);
}

/** Casa e Trabalho só podem ter um local cada. */
export function isUniquePlaceType(tipo: PlaceType): boolean {
  return tipo !== 'outro';
}

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Limpa espaços e, em Casa/Trabalho sem nome, usa o próprio tipo como nome. */
export function normalizePlaceInput(input: PlaceInput): PlaceInput {
  const nome = collapseSpaces(input.nome);
  return {
    ...input,
    nome: nome || (isUniquePlaceType(input.tipo) ? PLACE_TYPE_LABELS[input.tipo] : ''),
    endereco: collapseSpaces(input.endereco),
  };
}

function isValidCoordinate(value: number, limit: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= limit;
}

/** Valida um local já normalizado. */
export function validatePlaceInput(input: PlaceInput): {
  valid: boolean;
  errors: PlaceInputErrors;
} {
  const errors: PlaceInputErrors = {};

  if (!input.nome) {
    errors.nome = 'Dê um nome ao local.';
  } else if (input.nome.length > PLACE_NAME_MAX_LENGTH) {
    errors.nome = `Use no máximo ${PLACE_NAME_MAX_LENGTH} caracteres.`;
  }

  if (!isPlaceType(input.tipo)) {
    errors.tipo = 'Escolha o tipo do local.';
  }

  if (
    !input.endereco ||
    !isValidCoordinate(input.latitude, 90) ||
    !isValidCoordinate(input.longitude, 180)
  ) {
    errors.endereco = 'Escolha um endereço na busca ou use sua localização atual.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** Tipos únicos (Casa/Trabalho) já usados por outros locais, ignorando o local `exceptId`. */
export function getTakenUniqueTypes(places: readonly Place[], exceptId?: number): PlaceType[] {
  return PLACE_TYPES.filter(
    (tipo) =>
      isUniquePlaceType(tipo) &&
      places.some((place) => place.tipo === tipo && place.id !== exceptId)
  );
}

/** Separa os locais como a tela inicial mostra: atalhos de Casa e Trabalho e os demais. */
export function groupPlacesForHome(places: readonly Place[]): {
  casa: Place | null;
  trabalho: Place | null;
  outros: Place[];
} {
  return {
    casa: places.find((place) => place.tipo === 'casa') ?? null,
    trabalho: places.find((place) => place.tipo === 'trabalho') ?? null,
    outros: places.filter((place) => place.tipo === 'outro'),
  };
}
