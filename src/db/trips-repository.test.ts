import { migrateDbIfNeeded } from '@/db/migrations';
import { createTestConnection, type TestConnection } from '@/db/test-connection';
import {
  createTripsRepository,
  describeTripError,
  TripNotFoundError,
  TripValidationError,
  type TripsRepository,
} from '@/db/trips-repository';
import type { TripInput } from '@/lib/trips';

let db: TestConnection;
let repo: TripsRepository;

const AGORA = new Date(2026, 11, 15, 12, 0);

beforeEach(async () => {
  db = createTestConnection();
  await migrateDbIfNeeded(db);
  repo = createTripsRepository(db);
});

afterEach(() => {
  db.close();
});

/** Viagem no horário local informado. */
function viagem(quando: Date, extra: Partial<TripInput> = {}): TripInput {
  return {
    realizadaEm: quando.toISOString(),
    origemNome: 'Casa',
    destinoNome: 'Trabalho',
    distanciaM: 8_200,
    modo: 'onibus',
    custoEstimadoCentavos: 500,
    custoRealCentavos: null,
    duracaoEstimadaS: 2_400,
    economiaEstimadaCentavos: 1_200,
    observacao: null,
    ...extra,
  };
}

/** Insere direto no banco, com uma coluna extra (que não pode estar na lista fixa). */
function insertRaw(column: 'custo_real_centavos' | 'exemplo', value: string) {
  db.execRaw(
    `INSERT INTO trips (realizada_em, origem_nome, destino_nome, distancia_m, modo,
       custo_estimado_centavos, duracao_estimada_s, economia_estimada_centavos,
       criado_em, atualizado_em, ${column})
     VALUES ('2026-12-01T10:00:00.000Z', 'a', 'b', 100, 'carro', 650, 60, 0, '', '', ${value})`
  );
}

describe('trips-repository', () => {
  test('criar devolve a viagem salva, com datas', async () => {
    const trip = await repo.criar(viagem(new Date(2026, 11, 10, 8, 0)), AGORA);

    expect(trip).toMatchObject({
      origemNome: 'Casa',
      modo: 'onibus',
      custoEstimadoCentavos: 500,
      custoRealCentavos: null,
      exemplo: false,
    });
    expect(trip.id).toBeGreaterThan(0);
    expect(trip.realizadaEm).toBe(new Date(2026, 11, 10, 8, 0).toISOString());
    expect(trip.criadoEm).toBe(AGORA.toISOString());
  });

  test('criar normaliza nomes e observação', async () => {
    const trip = await repo.criar(
      viagem(new Date(2026, 11, 10), { destinoNome: '  Teatro   Amazonas ', observacao: '  ' }),
      AGORA
    );
    expect(trip.destinoNome).toBe('Teatro Amazonas');
    expect(trip.observacao).toBeNull();
  });

  test('criar recusa dados inválidos com mensagem em português', async () => {
    await expect(
      repo.criar(viagem(new Date(2026, 11, 10), { custoRealCentavos: 23.5 }), AGORA)
    ).rejects.toThrow(new TripValidationError('Informe um valor válido, como 23,50.'));
    await expect(repo.criar(viagem(new Date(2026, 11, 16)), AGORA)).rejects.toThrow(
      'A data da viagem não pode estar no futuro.'
    );
  });

  test('listarPorMes usa o mês local: início incluído, mês seguinte não', async () => {
    await repo.criar(viagem(new Date(2026, 10, 30, 23, 59), { destinoNome: 'Novembro' }), AGORA);
    await repo.criar(viagem(new Date(2026, 11, 1, 0, 0), { destinoNome: 'Primeiro' }), AGORA);
    await repo.criar(viagem(new Date(2026, 11, 14, 18, 0), { destinoNome: 'Meio' }), AGORA);
    db.execRaw(
      `INSERT INTO trips (realizada_em, origem_nome, destino_nome, distancia_m, modo,
         custo_estimado_centavos, duracao_estimada_s, economia_estimada_centavos, criado_em, atualizado_em)
       VALUES ('${new Date(2027, 0, 1, 0, 0).toISOString()}', 'a', 'Janeiro', 1, 'carro', 1, 1, 0, '', '')`
    );

    const dezembro = await repo.listarPorMes({ ano: 2026, mes: 11 });
    expect(dezembro.map((t) => t.destinoNome)).toEqual(['Meio', 'Primeiro']);

    const novembro = await repo.listarPorMes({ ano: 2026, mes: 10 });
    expect(novembro.map((t) => t.destinoNome)).toEqual(['Novembro']);
  });

  test('listarTodas traz as mais recentes primeiro', async () => {
    await repo.criar(viagem(new Date(2026, 9, 5), { destinoNome: 'Outubro' }), AGORA);
    await repo.criar(viagem(new Date(2026, 11, 5), { destinoNome: 'Dezembro' }), AGORA);
    expect((await repo.listarTodas()).map((t) => t.destinoNome)).toEqual(['Dezembro', 'Outubro']);
  });

  test('buscarPorId devolve null para id inexistente', async () => {
    expect(await repo.buscarPorId(999)).toBeNull();
  });

  test('atualizar muda data, valor pago e observação, mantendo o resto', async () => {
    const trip = await repo.criar(
      viagem(new Date(2026, 11, 10, 8, 0), { modo: 'app_carro', custoEstimadoCentavos: 2_225 }),
      AGORA
    );
    const depois = new Date(AGORA.getTime() + 60_000);

    const updated = await repo.atualizar(
      trip.id,
      {
        realizadaEm: new Date(2026, 11, 11, 9, 30).toISOString(),
        custoRealCentavos: 2_480,
        observacao: 'Tarifa dinâmica alta',
      },
      depois
    );

    expect(updated).toMatchObject({
      modo: 'app_carro',
      custoEstimadoCentavos: 2_225,
      custoRealCentavos: 2_480,
      observacao: 'Tarifa dinâmica alta',
      realizadaEm: new Date(2026, 11, 11, 9, 30).toISOString(),
      criadoEm: AGORA.toISOString(),
      atualizadoEm: depois.toISOString(),
    });
  });

  test('atualizar pode apagar o valor pago', async () => {
    const trip = await repo.criar(viagem(new Date(2026, 11, 10), { custoRealCentavos: 600 }), AGORA);
    const updated = await repo.atualizar(
      trip.id,
      { realizadaEm: trip.realizadaEm, custoRealCentavos: null, observacao: null },
      AGORA
    );
    expect(updated.custoRealCentavos).toBeNull();
  });

  test('atualizar ou excluir viagem que não existe', async () => {
    await expect(
      repo.atualizar(1, { realizadaEm: AGORA.toISOString(), custoRealCentavos: null, observacao: null }, AGORA)
    ).rejects.toBeInstanceOf(TripNotFoundError);
    await expect(repo.excluir(1)).resolves.toBeUndefined();
  });

  test('excluir remove a viagem', async () => {
    const trip = await repo.criar(viagem(new Date(2026, 11, 10)), AGORA);
    await repo.excluir(trip.id);
    expect(await repo.buscarPorId(trip.id)).toBeNull();
  });

  test('dados de exemplo: criados em lote e apagados sem tocar nos reais', async () => {
    await repo.criar(viagem(new Date(2026, 11, 10), { destinoNome: 'Real' }), AGORA);
    const criadas = await repo.criarVarias(
      [
        viagem(new Date(2026, 11, 1), { exemplo: true }),
        viagem(new Date(2026, 11, 2), { exemplo: true }),
      ],
      AGORA
    );

    expect(criadas).toBe(2);
    expect(await repo.contarExemplos()).toBe(2);
    expect(await repo.excluirExemplos()).toBe(2);
    expect((await repo.listarTodas()).map((t) => t.destinoNome)).toEqual(['Real']);
  });

  test('criarVarias é tudo ou nada', async () => {
    await expect(
      repo.criarVarias(
        [viagem(new Date(2026, 11, 1)), viagem(new Date(2026, 11, 2), { custoEstimadoCentavos: -1 })],
        AGORA
      )
    ).rejects.toBeInstanceOf(TripValidationError);
    expect(await repo.listarTodas()).toEqual([]);
  });

  test('criarVariasNaTransacao insere dentro de uma transação já aberta', async () => {
    let criadas = 0;
    await db.withExclusiveTransactionAsync(async (txn) => {
      criadas = await createTripsRepository(txn).criarVariasNaTransacao(
        [viagem(new Date(2026, 11, 1)), viagem(new Date(2026, 11, 2))],
        AGORA
      );
    });
    expect(criadas).toBe(2);
    expect(await repo.listarTodas()).toHaveLength(2);
  });

  test('criarVariasNaTransacao valida tudo antes de inserir', async () => {
    await expect(
      repo.criarVariasNaTransacao(
        [viagem(new Date(2026, 11, 1)), viagem(new Date(2026, 11, 2), { custoEstimadoCentavos: -1 })],
        AGORA
      )
    ).rejects.toBeInstanceOf(TripValidationError);
    expect(await repo.listarTodas()).toEqual([]);
  });

  test('describeTripError', () => {
    expect(describeTripError(new TripNotFoundError())).toBe(
      'Esta viagem não existe mais. Ela pode ter sido excluída.'
    );
    expect(describeTripError(new Error('SQLITE_BUSY'))).toBe(
      'Não foi possível salvar a viagem. Tente de novo.'
    );
  });
});

describe('regras do banco (mesmo sem passar pelo repositório)', () => {
  test('dinheiro com casas decimais é recusado: só centavos inteiros', () => {
    expect(() => insertRaw('custo_real_centavos', '12.5')).toThrow(/CHECK constraint failed/);
    expect(() => insertRaw('custo_real_centavos', '1250')).not.toThrow();
  });

  test('valor negativo e modo desconhecido são recusados', () => {
    expect(() => insertRaw('exemplo', '2')).toThrow(/CHECK constraint failed/);
    expect(() =>
      db.execRaw(
        `INSERT INTO trips (realizada_em, origem_nome, destino_nome, distancia_m, modo,
           custo_estimado_centavos, duracao_estimada_s, economia_estimada_centavos, criado_em, atualizado_em)
         VALUES ('x', 'a', 'b', 1, 'bicicleta', 1, 1, 0, '', '')`
      )
    ).toThrow(/CHECK constraint failed/);
    expect(() =>
      db.execRaw(
        `INSERT INTO trips (realizada_em, origem_nome, destino_nome, distancia_m, modo,
           custo_estimado_centavos, duracao_estimada_s, economia_estimada_centavos, criado_em, atualizado_em)
         VALUES ('x', 'a', 'b', 1, 'carro', -100, 1, 0, '', '')`
      )
    ).toThrow(/CHECK constraint failed/);
  });

  test('a tabela não tem nenhuma coluna de coordenadas', async () => {
    const colunas = await db.getAllAsync<{ name: string }>('PRAGMA table_info(trips)', []);
    const nomes = colunas.map((coluna) => coluna.name);
    expect(nomes).not.toEqual(expect.arrayContaining(['latitude']));
    expect(nomes.some((nome) => /lat|lon|coord/i.test(nome))).toBe(false);
  });
});
