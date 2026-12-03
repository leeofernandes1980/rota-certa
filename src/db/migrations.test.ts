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
    "SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND (name LIKE 'places%' OR name LIKE 'trips%') ORDER BY name",
    []
  );
  return rows.map((row) => row.name);
}

const SCHEMA_ATUAL = ['places', 'places_tipo_unico', 'trips', 'trips_realizada_em'];

describe('migrateDbIfNeeded', () => {
  test('aplica as migrações do zero até a versão atual', async () => {
    expect(await getDatabaseVersion(db)).toBe(0);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(DATABASE_VERSION).toBe(3);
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
