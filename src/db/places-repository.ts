/** Acesso à tabela `places` (locais salvos). */

import type { DatabaseConnection } from '@/db/connection';

import {
  isUniquePlaceType,
  normalizePlaceInput,
  PLACE_TYPE_LABELS,
  validatePlaceInput,
  type Place,
  type PlaceInput,
  type PlaceType,
} from '@/lib/places';

type PlaceRow = {
  id: number;
  nome: string;
  tipo: PlaceType;
  endereco: string;
  latitude: number;
  longitude: number;
  exemplo: number;
  criado_em: string;
  atualizado_em: string;
};

function toPlace(row: PlaceRow): Place {
  return {
    id: row.id,
    nome: row.nome,
    tipo: row.tipo,
    endereco: row.endereco,
    latitude: row.latitude,
    longitude: row.longitude,
    exemplo: row.exemplo === 1,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  };
}

/** Já existe outro local do tipo Casa ou Trabalho. */
export class PlaceTypeTakenError extends Error {
  readonly tipo: PlaceType;

  constructor(tipo: PlaceType) {
    super(
      `Você já tem um local salvo como ${PLACE_TYPE_LABELS[tipo]}. Edite-o pela tela inicial ou escolha outro tipo.`
    );
    this.name = 'PlaceTypeTakenError';
    this.tipo = tipo;
  }
}

/** Dados do local inválidos (ver `validatePlaceInput`). */
export class PlaceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlaceValidationError';
  }
}

export class PlaceNotFoundError extends Error {
  constructor() {
    super('Este local não existe mais. Ele pode ter sido excluído.');
    this.name = 'PlaceNotFoundError';
  }
}

/** Mensagem amigável para mostrar ao usuário quando salvar ou excluir falhar. */
export function describePlaceError(error: unknown): string {
  if (
    error instanceof PlaceTypeTakenError ||
    error instanceof PlaceValidationError ||
    error instanceof PlaceNotFoundError
  ) {
    return error.message;
  }
  return 'Não foi possível salvar o local. Tente de novo.';
}

function prepareInput(input: PlaceInput): PlaceInput {
  const normalized = normalizePlaceInput(input);
  const { valid, errors } = validatePlaceInput(normalized);
  if (!valid) {
    throw new PlaceValidationError(Object.values(errors)[0] ?? 'Dados do local inválidos.');
  }
  return normalized;
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('UNIQUE constraint failed');
}

const SELECT_PLACES = 'SELECT * FROM places';
const ORDER_PLACES = `ORDER BY CASE tipo WHEN 'casa' THEN 0 WHEN 'trabalho' THEN 1 ELSE 2 END,
  nome COLLATE NOCASE`;

export function createPlacesRepository(db: DatabaseConnection) {
  async function assertTypeAvailable(tipo: PlaceType, exceptId?: number) {
    if (!isUniquePlaceType(tipo)) return;
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM places WHERE tipo = ? AND id IS NOT ?',
      [tipo, exceptId ?? null]
    );
    if (existing) throw new PlaceTypeTakenError(tipo);
  }

  async function buscarPorId(id: number): Promise<Place | null> {
    const row = await db.getFirstAsync<PlaceRow>(`${SELECT_PLACES} WHERE id = ?`, [id]);
    return row ? toPlace(row) : null;
  }

  return {
    /** Todos os locais: Casa, Trabalho e depois os outros em ordem alfabética. */
    async listar(): Promise<Place[]> {
      const rows = await db.getAllAsync<PlaceRow>(`${SELECT_PLACES} ${ORDER_PLACES}`, []);
      return rows.map(toPlace);
    },

    buscarPorId,

    /** `exemplo` marca um local de demonstração (ver `src/db/demo-data.ts`). */
    async criar(input: PlaceInput, { exemplo = false }: { exemplo?: boolean } = {}): Promise<Place> {
      const data = prepareInput(input);
      await assertTypeAvailable(data.tipo);

      const agora = new Date().toISOString();
      try {
        const result = await db.runAsync(
          `INSERT INTO places
             (nome, tipo, endereco, latitude, longitude, exemplo, criado_em, atualizado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.nome,
            data.tipo,
            data.endereco,
            data.latitude,
            data.longitude,
            exemplo ? 1 : 0,
            agora,
            agora,
          ]
        );
        const created = await buscarPorId(result.lastInsertRowId);
        if (!created) throw new PlaceNotFoundError();
        return created;
      } catch (error) {
        if (isUniqueConstraintError(error)) throw new PlaceTypeTakenError(data.tipo);
        throw error;
      }
    },

    async atualizar(id: number, input: PlaceInput): Promise<Place> {
      const data = prepareInput(input);
      await assertTypeAvailable(data.tipo, id);

      try {
        const result = await db.runAsync(
          `UPDATE places
           SET nome = ?, tipo = ?, endereco = ?, latitude = ?, longitude = ?, atualizado_em = ?
           WHERE id = ?`,
          [
            data.nome,
            data.tipo,
            data.endereco,
            data.latitude,
            data.longitude,
            new Date().toISOString(),
            id,
          ]
        );
        if (result.changes === 0) throw new PlaceNotFoundError();
      } catch (error) {
        if (isUniqueConstraintError(error)) throw new PlaceTypeTakenError(data.tipo);
        throw error;
      }

      const updated = await buscarPorId(id);
      if (!updated) throw new PlaceNotFoundError();
      return updated;
    },

    async excluir(id: number): Promise<void> {
      await db.runAsync('DELETE FROM places WHERE id = ?', [id]);
    },

    /** Apaga só os locais de demonstração. Retorna quantos apagou. */
    async excluirExemplos(): Promise<number> {
      const result = await db.runAsync('DELETE FROM places WHERE exemplo = 1', []);
      return result.changes;
    },

    async contarExemplos(): Promise<number> {
      const row = await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM places WHERE exemplo = 1',
        []
      );
      return row?.total ?? 0;
    },
  };
}

export type PlacesRepository = ReturnType<typeof createPlacesRepository>;
