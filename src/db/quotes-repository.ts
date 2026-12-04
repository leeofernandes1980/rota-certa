/** Acesso à tabela `quotes` (cotações vistas nos apps de corrida). */

import type { DatabaseConnection } from '@/db/connection';
import type { AppDeCorridaId } from '@/lib/apps-de-corrida';
import {
  JANELA_COTACAO_MS,
  validateQuoteInput,
  type Quote,
  type QuoteInput,
  type QuoteMode,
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
  };
}

/** Dados da cotação inválidos (ver `validateQuoteInput`). */
export class QuoteValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuoteValidationError';
  }
}

/** Mensagem amigável quando salvar falhar. */
export function describeQuoteError(error: unknown): string {
  if (error instanceof QuoteValidationError) return error.message;
  return 'Não foi possível salvar a cotação. Tente de novo.';
}

export function createQuotesRepository(db: DatabaseConnection) {
  return {
    /** Salva a cotação com a data de agora e devolve como ficou guardada. */
    async inserir(input: QuoteInput, agora: Date = new Date()): Promise<Quote> {
      const erro = validateQuoteInput(input);
      if (erro) throw new QuoteValidationError(erro);

      const criadoEm = agora.toISOString();
      const result = await db.runAsync(
        `INSERT INTO quotes (
          criado_em, app, modo, distancia_m, duracao_s, horario, valor_centavos, estimativa_centavos
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          criadoEm,
          input.app,
          input.modo,
          input.distanciaM,
          input.duracaoS,
          input.horario,
          input.valorCentavos,
          input.estimativaCentavos,
        ]
      );
      return { ...input, id: result.lastInsertRowId, criadoEm };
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
          ORDER BY criado_em DESC, id DESC`,
        [desde, rota.distanciaM, rota.duracaoS]
      );
      return rows.map(toQuote);
    },
  };
}

export type QuotesRepository = ReturnType<typeof createQuotesRepository>;
