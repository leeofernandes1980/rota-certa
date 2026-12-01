/**
 * Conexão de banco PARA TESTES: implementa `DatabaseConnection` sobre o SQLite embutido do
 * Node (`node:sqlite`), com um banco novo em memória a cada chamada. Assim as migrações e os
 * repositórios rodam SQL de verdade nos testes, sem o app nem o expo-sqlite.
 * Não importe este arquivo no app.
 */

import { DatabaseSync } from 'node:sqlite';

import type { DatabaseConnection, RunResult, SQLiteValue } from '@/db/connection';

export type TestConnection = DatabaseConnection & {
  /** Executa SQL direto no banco, sem passar pelas regras do repositório. */
  execRaw(sql: string): void;
  close(): void;
};

export function createTestConnection(): TestConnection {
  const database = new DatabaseSync(':memory:');

  const connection: TestConnection = {
    async execAsync(source: string): Promise<void> {
      database.exec(source);
    },
    async getFirstAsync<T>(source: string, params: SQLiteValue[]): Promise<T | null> {
      return (database.prepare(source).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SQLiteValue[]): Promise<T[]> {
      return database.prepare(source).all(...params) as T[];
    },
    async runAsync(source: string, params: SQLiteValue[]): Promise<RunResult> {
      const result = database.prepare(source).run(...params);
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    async withExclusiveTransactionAsync(task): Promise<void> {
      database.exec('BEGIN EXCLUSIVE');
      try {
        await task(connection);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    execRaw(sql: string): void {
      database.exec(sql);
    },
    close(): void {
      database.close();
    },
  };

  return connection;
}
