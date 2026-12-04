import { migrateDbIfNeeded } from '@/db/migrations';
import {
  createQuotesRepository,
  describeQuoteError,
  QuoteValidationError,
  type QuotesRepository,
} from '@/db/quotes-repository';
import { createTestConnection, type TestConnection } from '@/db/test-connection';
import type { QuoteInput } from '@/lib/cotacoes';

let db: TestConnection;
let repo: QuotesRepository;

const AGORA = new Date(2026, 11, 4, 7, 30);
const ROTA = { distanciaM: 6_200, duracaoS: 420 };

function entrada(extra: Partial<QuoteInput> = {}): QuoteInput {
  return {
    app: 'uber',
    modo: 'app_carro',
    ...ROTA,
    horario: 450,
    valorCentavos: 1_840,
    estimativaCentavos: 1_525,
    ...extra,
  };
}

function minutosAntes(minutos: number): Date {
  return new Date(AGORA.getTime() - minutos * 60_000);
}

beforeEach(async () => {
  db = createTestConnection();
  await migrateDbIfNeeded(db);
  repo = createQuotesRepository(db);
});

afterEach(() => {
  db.close();
});

describe('inserir', () => {
  test('salva e devolve a cotação com id e data', async () => {
    const salva = await repo.inserir(entrada(), AGORA);

    expect(salva).toEqual({ ...entrada(), id: 1, criadoEm: AGORA.toISOString() });
    expect(await repo.listarRecentes(ROTA, AGORA)).toEqual([salva]);
  });

  test('não guarda coordenadas nem nomes de lugares', async () => {
    await repo.inserir(entrada(), AGORA);
    const row = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM quotes', []);
    expect(Object.keys(row ?? {}).sort()).toEqual(
      [
        'app',
        'criado_em',
        'distancia_m',
        'duracao_s',
        'estimativa_centavos',
        'horario',
        'id',
        'modo',
        'valor_centavos',
      ].sort()
    );
  });

  test('recusa cotação inválida com mensagem amigável, sem gravar', async () => {
    const erro = await repo.inserir(entrada({ valorCentavos: 0 }), AGORA).catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(QuoteValidationError);
    expect(describeQuoteError(erro)).toBe('Informe o valor, como 23,50.');
    expect(describeQuoteError(new Error('disco'))).toBe(
      'Não foi possível salvar a cotação. Tente de novo.'
    );
    expect(await db.getAllAsync('SELECT * FROM quotes', [])).toEqual([]);
  });
});

describe('listarRecentes', () => {
  test('só a mesma rota nos últimos 15 minutos, mais novas primeiro', async () => {
    const antiga = await repo.inserir(entrada(), minutosAntes(16));
    const limite = await repo.inserir(entrada({ app: '99' }), minutosAntes(15));
    const nova = await repo.inserir(entrada({ modo: 'app_moto' }), minutosAntes(1));
    await repo.inserir(entrada({ distanciaM: 9_000 }), minutosAntes(1));

    const recentes = await repo.listarRecentes(ROTA, AGORA);

    expect(recentes).toEqual([nova, limite]);
    expect(recentes).not.toContainEqual(antiga);
  });
});
