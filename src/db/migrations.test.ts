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
    "SELECT name FROM sqlite_master WHERE type IN ('table', 'index') AND name LIKE 'places%' ORDER BY name",
    []
  );
  return rows.map((row) => row.name);
}

describe('migrateDbIfNeeded', () => {
  test('aplica as migrações do zero até a versão atual', async () => {
    expect(await getDatabaseVersion(db)).toBe(0);

    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(await schemaObjects()).toEqual(['places', 'places_tipo_unico']);
  });

  test('rodar de novo não muda nada', async () => {
    await migrateDbIfNeeded(db);
    await migrateDbIfNeeded(db);

    expect(await getDatabaseVersion(db)).toBe(DATABASE_VERSION);
    expect(await schemaObjects()).toEqual(['places', 'places_tipo_unico']);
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
