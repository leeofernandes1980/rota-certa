import { mudancasNoBanco } from '@/db/avisos';
import { migrateDbIfNeeded } from '@/db/migrations';
import {
  createQuotesRepository,
  describeQuoteError,
  QuoteNotFoundError,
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
    viagemS: 480,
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

    expect(salva).toEqual({ ...entrada(), id: 1, criadoEm: AGORA.toISOString(), exemplo: false });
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
        'exemplo',
        'horario',
        'id',
        'modo',
        'valor_centavos',
        'viagem_s',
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

describe('gestão das cotações (Minhas cotações)', () => {
  test('lista todas, mais novas primeiro', async () => {
    const primeira = await repo.inserir(entrada(), minutosAntes(60 * 24));
    const segunda = await repo.inserir(entrada({ app: '99' }), minutosAntes(5));
    expect(await repo.listarTodas()).toEqual([segunda, primeira]);
  });

  test('edita só o valor, validando', async () => {
    const salva = await repo.inserir(entrada(), AGORA);

    expect(await repo.atualizarValor(salva.id, 2_100)).toEqual({ ...salva, valorCentavos: 2_100 });
    await expect(repo.atualizarValor(salva.id, 0)).rejects.toBeInstanceOf(QuoteValidationError);
    const naoExiste = await repo.atualizarValor(999, 2_000).catch((e: unknown) => e);
    expect(naoExiste).toBeInstanceOf(QuoteNotFoundError);
    expect(describeQuoteError(naoExiste)).toBe('Cotação não encontrada.');
  });

  test('exclui uma e exclui todas', async () => {
    const a = await repo.inserir(entrada(), AGORA);
    const b = await repo.inserir(entrada({ app: '99' }), AGORA);
    await repo.inserir(entrada({ app: 'indrive' }), AGORA);

    await repo.excluir(a.id);
    expect((await repo.listarTodas()).map((q) => q.id)).not.toContain(a.id);
    expect(await repo.buscar(b.id)).toEqual(b);

    expect(await repo.excluirTodas()).toBe(2);
    expect(await repo.listarTodas()).toEqual([]);
  });

  test('excluir todas avisa as telas abertas (o DELETE sem WHERE não aciona o listener)', async () => {
    await repo.inserir(entrada(), AGORA);
    const ouvinte = jest.fn();
    const parar = mudancasNoBanco.ouvir(ouvinte);
    try {
      await repo.excluirTodas();
      expect(ouvinte).toHaveBeenCalledTimes(1);
      expect([...ouvinte.mock.calls[0][0]]).toEqual(['quotes']);
    } finally {
      parar();
    }
  });

  test('cotações de exemplo: contadas e apagadas sem tocar nas reais', async () => {
    const real = await repo.inserir(entrada(), AGORA);
    expect(
      await repo.inserirVariasNaTransacao([
        { ...entrada({ app: '99' }), criadoEm: minutosAntes(30).toISOString(), exemplo: true },
        { ...entrada({ viagemS: null }), criadoEm: minutosAntes(90).toISOString(), exemplo: true },
      ])
    ).toBe(2);

    expect(await repo.contarExemplos()).toBe(2);
    const exemplos = (await repo.listarTodas()).filter((q) => q.exemplo);
    expect(exemplos.map((q) => q.viagemS)).toEqual([480, null]);

    expect(await repo.excluirExemplos()).toBe(2);
    expect(await repo.listarTodas()).toEqual([real]);
  });

  test('exemplo inválido também é recusado', async () => {
    await expect(
      repo.inserirVariasNaTransacao([
        { ...entrada({ valorCentavos: -1 }), criadoEm: AGORA.toISOString(), exemplo: true },
      ])
    ).rejects.toBeInstanceOf(QuoteValidationError);
  });
});
