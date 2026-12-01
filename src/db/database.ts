/**
 * Banco de dados local (expo-sqlite) e suas migrações.
 *
 * A versão do banco fica em `PRAGMA user_version`. Cada item de `MIGRATIONS` leva o banco
 * para a versão seguinte (o item 0 cria a versão 1, o item 1 cria a versão 2...).
 * Para evoluir o banco, acrescente uma nova migração NO FIM da lista e nunca altere uma
 * que já foi publicada: aparelhos com versões antigas rodam só as que faltam.
 */

import {
  SQLiteProvider,
  type SQLiteDatabase,
  type SQLiteOpenOptions,
  type SQLiteProviderProps,
} from 'expo-sqlite';
import { createElement, type PropsWithChildren } from 'react';

export const DATABASE_NAME = 'rotacerta.db';

/** Necessário para `addDatabaseChangeListener` avisar as telas quando os dados mudam. */
const DATABASE_OPTIONS: SQLiteOpenOptions = { enableChangeListener: true };

type Migration = (db: SQLiteDatabase) => Promise<void>;

const MIGRATIONS: readonly Migration[] = [
  // Versão 1: locais salvos. Só pode haver um local de cada tipo "casa" e "trabalho".
  async (db) => {
    await db.execAsync(`
      CREATE TABLE places (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('casa', 'trabalho', 'outro')),
        endereco TEXT NOT NULL,
        latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
        longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      );
      CREATE UNIQUE INDEX places_tipo_unico ON places (tipo) WHERE tipo IN ('casa', 'trabalho');
    `);
  },
];

export const DATABASE_VERSION = MIGRATIONS.length;

/** Roda as migrações pendentes, cada uma em sua própria transação. */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  if (version > DATABASE_VERSION) {
    console.warn(
      `Banco na versão ${version}, mais nova que a do app (${DATABASE_VERSION}). Nenhuma migração foi aplicada.`
    );
    return;
  }

  while (version < DATABASE_VERSION) {
    const migrate = MIGRATIONS[version];
    const nextVersion = version + 1;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await migrate(txn);
      await txn.execAsync(`PRAGMA user_version = ${nextVersion}`);
    });
    version = nextVersion;
  }
}

/** Abre o banco, aplica as migrações e só então mostra o conteúdo. */
export function DatabaseProvider({ children }: PropsWithChildren) {
  // createElement em vez de JSX para este arquivo continuar .ts. Os filhos vão como argumento;
  // a tipagem do SQLiteProvider exige `children` nas props, daí a conversão de tipo.
  const props: Omit<SQLiteProviderProps, 'children'> = {
    databaseName: DATABASE_NAME,
    options: DATABASE_OPTIONS,
    onInit: migrateDbIfNeeded,
  };
  return createElement(SQLiteProvider, props as SQLiteProviderProps, children);
}
