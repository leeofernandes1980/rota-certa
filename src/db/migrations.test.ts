import { DATABASE_VERSION, getDatabaseVersion, migrateDbIfNeeded } from '@/db/migrations';
import { createTestConnection, type TestConnection } from '@/db/test-connection';

let db: TestConnection;

beforeEach(() => {
  db = createTestConnection();
});

afterEach(() => {
  db.close();
});

async function schemaObjects(): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND (name LIKE 'places%' OR name LIKE 'trips%' OR name LIKE 'quotes%') ORDER BY name",
    []
  );
  return rows.map((row) => row.name);
}

const SCHEMA_ATUAL = [
  'places',
  'places_tipo_unico',
  'quotes',
  'quotes_criado_em',
  'trips',
  'trips_realizada_em',
];

describe('migrateDbIfNeeded', () => {
  test('aplica as migrações do zero até a versão atual', async () => {
    expect(await getDatabaseVersion(db)).toBe(0);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(DATABASE_VERSION).toBe(5);
    expect(await schemaObjects()).toEqual(SCHEMA_ATUAL);
  });

  test('rodar de novo não muda nada', async () => {
    await migrateDbIfNeeded(db);
    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(await schemaObjects()).toEqual(SCHEMA_ATUAL);
  });

  test('banco da versão 1 (com locais salvos) sobe para a 2 sem perder dados', async () => {
    // Recria o banco como estava na Fase 3: só a tabela de locais, na versão 1.
    db.execRaw(`
      CREATE TABLE places (
        id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('casa', 'trabalho', 'outro')), endereco TEXT NOT NULL,
        latitude REAL NOT NULL, longitude REAL NOT NULL, criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      );
      CREATE UNIQUE INDEX places_tipo_unico ON places (tipo) WHERE tipo IN ('casa', 'trabalho');
      INSERT INTO places (nome, tipo, endereco, latitude, longitude, criado_em, atualizado_em)
        VALUES ('Casa', 'casa', 'Rua A', -3.1, -60, '', '');
      PRAGMA user_version = 1;
    `);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(await schemaObjects()).toEqual(SCHEMA_ATUAL);
    const places = await db.getAllAsync<{ nome: string }>('SELECT nome FROM places', []);
    expect(places).toEqual([{ nome: 'Casa' }]);
  });

  test('versão 3: locais existentes ficam como reais (exemplo = 0) e o banco recusa outro valor', async () => {
    await migrateDbIfNeeded(db);
    db.execRaw(`INSERT INTO places (nome, tipo, endereco, latitude, longitude, criado_em, atualizado_em)
      VALUES ('Casa', 'casa', 'Rua A', -3.1, -60, '', '')`);

    const row = await db.getFirstAsync<{ exemplo: number }>('SELECT exemplo FROM places', []);
    expect(row).toEqual({ exemplo: 0 });
    expect(() =>
      db.execRaw(`INSERT INTO places (nome, tipo, endereco, latitude, longitude, exemplo, criado_em, atualizado_em)
        VALUES ('X', 'outro', 'Rua B', -3.1, -60, 2, '', '')`)
    ).toThrow(/CHECK constraint failed/);
  });

  test('versão 4: banco da versão 3 ganha a tabela de cotações sem perder viagens nem locais', async () => {
    await migrateDbIfNeeded(db);
    // Volta o banco para como estava na versão 3: sem a tabela de cotações.
    db.execRaw('DROP TABLE quotes; PRAGMA user_version = 3;');
    expect(await getDatabaseVersion(db)).toBe(3);
    db.execRaw(`
      INSERT INTO places (nome, tipo, endereco, latitude, longitude, exemplo, criado_em, atualizado_em)
        VALUES ('Casa', 'casa', 'Rua A', -3.1, -60, 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
               ('Arena', 'outro', 'Av. B', -3.08, -60.02, 1, '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z');
      INSERT INTO trips (realizada_em, origem_nome, destino_nome, distancia_m, modo,
          custo_estimado_centavos, custo_real_centavos, duracao_estimada_s,
          economia_estimada_centavos, observacao, exemplo, criado_em, atualizado_em)
        VALUES ('2026-01-03T12:00:00.000Z', 'Casa', 'Arena', 4400, 'app_carro', 1525, 1840, 900, 0,
                'chuva', 0, '2026-01-03T12:00:00.000Z', '2026-01-03T12:00:00.000Z'),
               ('2026-01-04T12:00:00.000Z', 'Arena', 'Casa', 4400, 'onibus', 500, NULL, 1500, 1025,
                NULL, 1, '2026-01-04T12:00:00.000Z', '2026-01-04T12:00:00.000Z');
    `);
    const placesAntes = await db.getAllAsync('SELECT * FROM places ORDER BY id', []);
    const tripsAntes = await db.getAllAsync('SELECT * FROM trips ORDER BY id', []);
    expect(placesAntes).toHaveLength(2);
    expect(tripsAntes).toHaveLength(2);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(await schemaObjects()).toEqual(SCHEMA_ATUAL);
    // Linhas idênticas, coluna a coluna, e a tabela nova começa vazia.
    expect(await db.getAllAsync('SELECT * FROM places ORDER BY id', [])).toEqual(placesAntes);
    expect(await db.getAllAsync('SELECT * FROM trips ORDER BY id', [])).toEqual(tripsAntes);
    expect(await db.getAllAsync('SELECT * FROM quotes', [])).toEqual([]);
  });

  test('versão 4: cotações sem coordenadas e com dinheiro em centavos inteiros', async () => {
    await migrateDbIfNeeded(db);
    const colunas = await db.getAllAsync<{ name: string }>("SELECT name FROM pragma_table_info('quotes')", []);
    expect(colunas.map((coluna) => coluna.name)).toEqual([
      'id',
      'criado_em',
      'app',
      'modo',
      'distancia_m',
      'duracao_s',
      'horario',
      'valor_centavos',
      'estimativa_centavos',
      'exemplo',
      'viagem_s',
    ]);

    const inserir = (app: string, modo: string, horario: string, valor: string) =>
      db.execRaw(`INSERT INTO quotes (criado_em, app, modo, distancia_m, duracao_s, horario,
        valor_centavos, estimativa_centavos) VALUES ('', '${app}', '${modo}', 6200, 420, ${horario}, ${valor}, 1500)`);

    inserir('uber', 'app_carro', '450', '1840');
    expect(() => inserir('uber', 'app_carro', '450', '18.4')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('uber', 'app_carro', '450', '0')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('cabify', 'app_carro', '450', '1840')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('99', 'onibus', '450', '1840')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('99', 'app_moto', '1440', '1840')).toThrow(/CHECK constraint failed/);
  });

  test('versão 5: banco da versão 4 com cotações ganha exemplo e viagem_s sem perder nada', async () => {
    await migrateDbIfNeeded(db);
    // Volta a tabela de cotações para como era na versão 4.
    db.execRaw(`
      DROP TABLE quotes;
      CREATE TABLE quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        criado_em TEXT NOT NULL,
        app TEXT NOT NULL CHECK (app IN ('uber', '99', 'indrive')),
        modo TEXT NOT NULL CHECK (modo IN ('app_carro', 'app_moto')),
        distancia_m INTEGER NOT NULL CHECK (typeof(distancia_m) = 'integer' AND distancia_m >= 0),
        duracao_s INTEGER NOT NULL CHECK (typeof(duracao_s) = 'integer' AND duracao_s >= 0),
        horario INTEGER NOT NULL
          CHECK (typeof(horario) = 'integer' AND horario BETWEEN 0 AND 1439),
        valor_centavos INTEGER NOT NULL
          CHECK (typeof(valor_centavos) = 'integer' AND valor_centavos > 0),
        estimativa_centavos INTEGER NOT NULL
          CHECK (typeof(estimativa_centavos) = 'integer' AND estimativa_centavos >= 0)
      );
      CREATE INDEX quotes_criado_em ON quotes (criado_em);
      INSERT INTO quotes (criado_em, app, modo, distancia_m, duracao_s, horario, valor_centavos,
          estimativa_centavos)
        VALUES ('2026-12-04T12:46:00.000Z', 'uber', 'app_carro', 6200, 420, 586, 1490, 1425),
               ('2026-12-04T13:00:00.000Z', '99', 'app_moto', 6200, 420, 600, 990, 1001);
      INSERT INTO places (nome, tipo, endereco, latitude, longitude, criado_em, atualizado_em)
        VALUES ('Casa', 'casa', 'Rua A', -3.1, -60, '', '');
      PRAGMA user_version = 4;
    `);
    const antes = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM quotes ORDER BY id', []);
    const placesAntes = await db.getAllAsync('SELECT * FROM places ORDER BY id', []);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(5);
    expect(await schemaObjects()).toEqual(SCHEMA_ATUAL);
    // As cotações antigas ficam iguais, como reais e sem o tempo de viagem.
    expect(await db.getAllAsync('SELECT * FROM quotes ORDER BY id', [])).toEqual(
      antes.map((linha) => ({ ...linha, exemplo: 0, viagem_s: null }))
    );
    expect(await db.getAllAsync('SELECT * FROM places ORDER BY id', [])).toEqual(placesAntes);

    const inserir = (exemplo: string, viagem: string) =>
      db.execRaw(`INSERT INTO quotes (criado_em, app, modo, distancia_m, duracao_s, horario,
        valor_centavos, estimativa_centavos, exemplo, viagem_s)
        VALUES ('', 'uber', 'app_carro', 6200, 420, 450, 1840, 1500, ${exemplo}, ${viagem})`);
    inserir('1', '480');
    inserir('0', 'NULL');
    expect(() => inserir('2', '480')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('0', '48.5')).toThrow(/CHECK constraint failed/);
    expect(() => inserir('0', '-1')).toThrow(/CHECK constraint failed/);
  });

  test('banco de uma versão mais nova do app não é alterado', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    db.execRaw('PRAGMA user_version = 99');

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(99);
    expect(await schemaObjects()).toEqual([]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('migração que falha é desfeita e não avança a versão', async () => {
    // Simula um banco inconsistente: a tabela já existe, então a migração 1 falha.
    db.execRaw('CREATE TABLE places (id INTEGER PRIMARY KEY)');

    await expect(migrateDbIfNeeded(db)).rejects.toThrow(/already exists/);

    expect(await getDatabaseVersion(db)).toBe(0);
    expect(await schemaObjects()).toEqual(['places']);
  });
});
