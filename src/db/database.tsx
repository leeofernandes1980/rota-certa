/** Banco de dados local (expo-sqlite). As migrações ficam em `src/db/migrations.ts`. */

import { SQLiteProvider, type SQLiteOpenOptions } from 'expo-sqlite';
import type { PropsWithChildren } from 'react';

import { migrateDbIfNeeded } from '@/db/migrations';

export const DATABASE_NAME = 'rotacerta.db';

/** Necessário para `addDatabaseChangeListener` avisar as telas quando os dados mudam. */
const DATABASE_OPTIONS: SQLiteOpenOptions = { enableChangeListener: true };

/** Abre o banco, aplica as migrações e só então mostra o conteúdo. */
export function DatabaseProvider({ children }: PropsWithChildren) {
  return (
    <SQLiteProvider
      databaseName={DATABASE_NAME}
      options={DATABASE_OPTIONS}
      onInit={migrateDbIfNeeded}>
      {children}
    </SQLiteProvider>
  );
}
