/**
 * Conexão mínima com o banco de que as migrações e os repositórios precisam.
 *
 * É um subconjunto da API do `expo-sqlite`: no app, o `SQLiteDatabase` devolvido por
 * `useSQLiteContext()` já satisfaz esta interface. Nos testes, `createTestConnection()`
 * implementa a mesma interface sobre o SQLite embutido do Node, então o SQL de verdade
 * (CHECKs, índices, PRAGMAs) é exercitado sem o app rodando.
 */

export type SQLiteValue = string | number | null;

export type RunResult = {
  /** ID da última linha inserida. */
  lastInsertRowId: number;
  /** Quantidade de linhas alteradas. */
  changes: number;
};

/**
 * `params` é obrigatório (use `[]` quando não houver): assim a assinatura continua compatível
 * com a do `expo-sqlite`, que não aceita `undefined` nesse argumento.
 */
export interface DatabaseConnection {
  execAsync(source: string): Promise<void>;
  getFirstAsync<T>(source: string, params: SQLiteValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteValue[]): Promise<T[]>;
  runAsync(source: string, params: SQLiteValue[]): Promise<RunResult>;
  /** Executa `task` numa transação exclusiva; desfaz tudo se ela lançar erro. */
  withExclusiveTransactionAsync(task: (txn: DatabaseConnection) => Promise<void>): Promise<void>;
}
