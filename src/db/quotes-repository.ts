/** Acesso à tabela `quotes` (cotações vistas nos apps de corrida). */

import { mudancasNoBanco } from '@/db/avisos';
import type { DatabaseConnection } from '@/db/connection';
import type { AppDeCorridaId } from '@/lib/apps-de-corrida';
import {
  JANELA_COTACAO_MS,
  validarValorCotacao,
  validateQuoteInput,
  type Quote,
  type QuoteInput,
  type QuoteMode,
  type QuoteSeed,
  type RotaDaCotacao,
} from '@/lib/cotacoes';

type QuoteRow = {
  id: number;
  criado_em: string;
  app: AppDeCorridaId;
  modo: QuoteMode;
  distancia_m: number;
  duracao_s: number;
  horario: number;
  valor_centavos: number;
  estimativa_centavos: number;
  viagem_s: number | null;
  exemplo: number;
};

function toQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    criadoEm: row.criado_em,
    app: row.app,
    modo: row.modo,
    distanciaM: row.distancia_m,
    duracaoS: row.duracao_s,
    horario: row.horario,
    valorCentavos: row.valor_centavos,
    estimativaCentavos: row.estimativa_centavos,
    viagemS: row.viagem_s,
    exemplo: row.exemplo === 1,
  };
}

/** Dados da cotação inválidos (ver `validateQuoteInput`). */
export class QuoteValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuoteValidationError';
  }
}

export class QuoteNotFoundError extends Error {
  constructor() {
    super('Cotação não encontrada.');
    this.name = 'QuoteNotFoundError';
  }
}

/** Mensagem amigável quando salvar falhar. */
export function describeQuoteError(error: unknown): string {
  if (error instanceof QuoteValidationError || error instanceof QuoteNotFoundError) {
    return error.message;
  }
  return 'Não foi possível salvar a cotação. Tente de novo.';
}

const ORDEM_MAIS_NOVAS = 'ORDER BY criado_em DESC, id DESC';

export function createQuotesRepository(db: DatabaseConnection) {
  async function inserirLinha(input: QuoteInput, criadoEm: string, exemplo: boolean): Promise<number> {
    const erro = validateQuoteInput(input);
    if (erro) throw new QuoteValidationError(erro);

    const result = await db.runAsync(
      `INSERT INTO quotes (
        criado_em, app, modo, distancia_m, duracao_s, horario, valor_centavos, estimativa_centavos,
        viagem_s, exemplo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        criadoEm,
        input.app,
        input.modo,
        input.distanciaM,
        input.duracaoS,
        input.horario,
        input.valorCentavos,
        input.estimativaCentavos,
        input.viagemS,
        exemplo ? 1 : 0,
      ]
    );
    return result.lastInsertRowId;
  }

  async function buscar(id: number): Promise<Quote | null> {
    const row = await db.getFirstAsync<QuoteRow>('SELECT * FROM quotes WHERE id = ?', [id]);
    return row ? toQuote(row) : null;
  }

  return {
    /** Salva a cotação com a data de agora e devolve como ficou guardada. */
    async inserir(input: QuoteInput, agora: Date = new Date()): Promise<Quote> {
      const criadoEm = agora.toISOString();
      const id = await inserirLinha(input, criadoEm, false);
      return { ...input, id, criadoEm, exemplo: false };
    },

    /**
     * Várias cotações com data própria, dentro da transação de quem chama (dados de exemplo).
     * Devolve quantas inseriu.
     */
    async inserirVariasNaTransacao(seeds: readonly QuoteSeed[]): Promise<number> {
      for (const { criadoEm, exemplo, ...input } of seeds) {
        await inserirLinha(input, criadoEm, exemplo);
      }
      return seeds.length;
    },

    buscar,

    /** Todas as cotações, mais novas primeiro. */
    async listarTodas(): Promise<Quote[]> {
      const rows = await db.getAllAsync<QuoteRow>(`SELECT * FROM quotes ${ORDEM_MAIS_NOVAS}`, []);
      return rows.map(toQuote);
    },

    /**
     * Cotações da rota feitas desde `JANELA_COTACAO_MS` antes de `agora`, mais novas primeiro.
     * Quem chama escolhe a mais nova de cada app com `cotacoesRecentes`.
     */
    async listarRecentes(rota: RotaDaCotacao, agora: Date = new Date()): Promise<Quote[]> {
      const desde = new Date(agora.getTime() - JANELA_COTACAO_MS).toISOString();
      const rows = await db.getAllAsync<QuoteRow>(
        `SELECT * FROM quotes
          WHERE criado_em >= ? AND distancia_m = ? AND duracao_s = ?
          ${ORDEM_MAIS_NOVAS}`,
        [desde, rota.distanciaM, rota.duracaoS]
      );
      return rows.map(toQuote);
    },

    /** Corrige o valor visto no app (o resto da cotação não muda). */
    async atualizarValor(id: number, valorCentavos: number): Promise<Quote> {
      const erro = validarValorCotacao(valorCentavos);
      if (erro) throw new QuoteValidationError(erro);
      const result = await db.runAsync('UPDATE quotes SET valor_centavos = ? WHERE id = ?', [
        valorCentavos,
        id,
      ]);
      const atualizada = result.changes > 0 ? await buscar(id) : null;
      if (!atualizada) throw new QuoteNotFoundError();
      return atualizada;
    },

    async excluir(id: number): Promise<void> {
      await db.runAsync('DELETE FROM quotes WHERE id = ?', [id]);
    },

    /** Apaga todas as cotações, reais e de exemplo. Devolve quantas apagou. */
    async excluirTodas(): Promise<number> {
      const result = await db.runAsync('DELETE FROM quotes', []);
      // DELETE sem WHERE usa a otimização de truncate do SQLite, que não aciona o listener do
      // expo-sqlite: as telas abertas são avisadas à parte.
      mudancasNoBanco.avisar(['quotes']);
      return result.changes;
    },

    async contarExemplos(): Promise<number> {
      const row = await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM quotes WHERE exemplo = 1',
        []
      );
      return row?.total ?? 0;
    },

    async excluirExemplos(): Promise<number> {
      const result = await db.runAsync('DELETE FROM quotes WHERE exemplo = 1', []);
      return result.changes;
    },
  };
}

export type QuotesRepository = ReturnType<typeof createQuotesRepository>;
