/** Acesso à tabela `trips` (viagens registradas). */

import type { DatabaseConnection } from '@/db/connection';
import { fimDoMes, inicioDoMes, type MesRef } from '@/lib/calendar';
import {
  normalizeTripInput,
  validateTripInput,
  type Trip,
  type TripInput,
  type TripMode,
  type TripUpdate,
} from '@/lib/trips';

type TripRow = {
  id: number;
  realizada_em: string;
  origem_nome: string;
  destino_nome: string;
  distancia_m: number;
  modo: TripMode;
  custo_estimado_centavos: number;
  custo_real_centavos: number | null;
  duracao_estimada_s: number;
  economia_estimada_centavos: number;
  observacao: string | null;
  exemplo: number;
  criado_em: string;
  atualizado_em: string;
};

function toTrip(row: TripRow): Trip {
  return {
    id: row.id,
    realizadaEm: row.realizada_em,
    origemNome: row.origem_nome,
    destinoNome: row.destino_nome,
    distanciaM: row.distancia_m,
    modo: row.modo,
    custoEstimadoCentavos: row.custo_estimado_centavos,
    custoRealCentavos: row.custo_real_centavos,
    duracaoEstimadaS: row.duracao_estimada_s,
    economiaEstimadaCentavos: row.economia_estimada_centavos,
    observacao: row.observacao,
    exemplo: row.exemplo === 1,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  };
}

/** Dados da viagem inválidos (ver `validateTripInput`). */
export class TripValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TripValidationError';
  }
}

export class TripNotFoundError extends Error {
  constructor() {
    super('Esta viagem não existe mais. Ela pode ter sido excluída.');
    this.name = 'TripNotFoundError';
  }
}

/** Mensagem amigável para mostrar ao usuário quando salvar ou excluir falhar. */
export function describeTripError(error: unknown): string {
  if (error instanceof TripValidationError || error instanceof TripNotFoundError) {
    return error.message;
  }
  return 'Não foi possível salvar a viagem. Tente de novo.';
}

function prepareInput(input: TripInput, agora: Date): TripInput {
  const normalized = normalizeTripInput(input);
  const { valid, errors } = validateTripInput(normalized, agora);
  if (!valid) {
    throw new TripValidationError(Object.values(errors)[0] ?? 'Dados da viagem inválidos.');
  }
  return normalized;
}

const INSERT_TRIP = `INSERT INTO trips (
  realizada_em, origem_nome, destino_nome, distancia_m, modo, custo_estimado_centavos,
  custo_real_centavos, duracao_estimada_s, economia_estimada_centavos, observacao, exemplo,
  criado_em, atualizado_em
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function insertParams(data: TripInput, agoraIso: string) {
  return [
    data.realizadaEm,
    data.origemNome,
    data.destinoNome,
    data.distanciaM,
    data.modo,
    data.custoEstimadoCentavos,
    data.custoRealCentavos,
    data.duracaoEstimadaS,
    data.economiaEstimadaCentavos,
    data.observacao,
    data.exemplo ? 1 : 0,
    agoraIso,
    agoraIso,
  ];
}

async function inserirTodas(db: DatabaseConnection, prepared: readonly TripInput[], agora: Date) {
  const agoraIso = agora.toISOString();
  for (const data of prepared) {
    await db.runAsync(INSERT_TRIP, insertParams(data, agoraIso));
  }
}

/** Mais recentes primeiro; em empate de horário, a registrada por último primeiro. */
const ORDER_TRIPS = 'ORDER BY realizada_em DESC, id DESC';

export function createTripsRepository(db: DatabaseConnection) {
  async function buscarPorId(id: number): Promise<Trip | null> {
    const row = await db.getFirstAsync<TripRow>('SELECT * FROM trips WHERE id = ?', [id]);
    return row ? toTrip(row) : null;
  }

  /** Viagens com `inicio <= realizada_em < fim`. As datas em ISO UTC ordenam como texto. */
  async function listarPeriodo(inicio: Date, fim: Date): Promise<Trip[]> {
    const rows = await db.getAllAsync<TripRow>(
      `SELECT * FROM trips WHERE realizada_em >= ? AND realizada_em < ? ${ORDER_TRIPS}`,
      [inicio.toISOString(), fim.toISOString()]
    );
    return rows.map(toTrip);
  }

  return {
    buscarPorId,
    listarPeriodo,

    /** Viagens de um mês do calendário local, mais recentes primeiro. */
    listarPorMes(mes: MesRef): Promise<Trip[]> {
      return listarPeriodo(inicioDoMes(mes), fimDoMes(mes));
    },

    async listarTodas(): Promise<Trip[]> {
      const rows = await db.getAllAsync<TripRow>(`SELECT * FROM trips ${ORDER_TRIPS}`, []);
      return rows.map(toTrip);
    },

    async criar(input: TripInput, agora: Date = new Date()): Promise<Trip> {
      const data = prepareInput(input, agora);
      const result = await db.runAsync(INSERT_TRIP, insertParams(data, agora.toISOString()));
      const created = await buscarPorId(result.lastInsertRowId);
      if (!created) throw new TripNotFoundError();
      return created;
    },

    /** Cria várias de uma vez, numa transação só (tudo ou nada). Retorna quantas criou. */
    async criarVarias(inputs: readonly TripInput[], agora: Date = new Date()): Promise<number> {
      const prepared = inputs.map((input) => prepareInput(input, agora));
      await db.withExclusiveTransactionAsync((txn) => inserirTodas(txn, prepared, agora));
      return prepared.length;
    },

    /**
     * Como `criarVarias`, mas sem abrir transação própria: para usar com um repositório criado
     * sobre a conexão de uma transação que já está aberta (ex.: `src/db/demo-data.ts`).
     */
    async criarVariasNaTransacao(inputs: readonly TripInput[], agora: Date = new Date()): Promise<number> {
      const prepared = inputs.map((input) => prepareInput(input, agora));
      await inserirTodas(db, prepared, agora);
      return prepared.length;
    },

    /** Muda quando foi, o valor pago e a observação (o resto vem da comparação). */
    async atualizar(id: number, update: TripUpdate, agora: Date = new Date()): Promise<Trip> {
      const current = await buscarPorId(id);
      if (!current) throw new TripNotFoundError();

      const data = prepareInput({ ...current, ...update }, agora);
      const result = await db.runAsync(
        `UPDATE trips SET realizada_em = ?, custo_real_centavos = ?, observacao = ?, atualizado_em = ?
         WHERE id = ?`,
        [data.realizadaEm, data.custoRealCentavos, data.observacao, agora.toISOString(), id]
      );
      if (result.changes === 0) throw new TripNotFoundError();

      const updated = await buscarPorId(id);
      if (!updated) throw new TripNotFoundError();
      return updated;
    },

    async excluir(id: number): Promise<void> {
      await db.runAsync('DELETE FROM trips WHERE id = ?', [id]);
    },

    /** Apaga só os dados de demonstração. Retorna quantos apagou. */
    async excluirExemplos(): Promise<number> {
      const result = await db.runAsync('DELETE FROM trips WHERE exemplo = 1', []);
      return result.changes;
    },

    async contarExemplos(): Promise<number> {
      const row = await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM trips WHERE exemplo = 1',
        []
      );
      return row?.total ?? 0;
    },
  };
}

export type TripsRepository = ReturnType<typeof createTripsRepository>;
