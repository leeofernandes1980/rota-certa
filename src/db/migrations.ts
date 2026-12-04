/**
 * Migrações do banco local. Lógica pura (sem React), testável com qualquer `DatabaseConnection`.
 *
 * A versão do banco fica em `PRAGMA user_version`. Cada item de `MIGRATIONS` leva o banco
 * para a versão seguinte (o item 0 cria a versão 1, o item 1 cria a versão 2...).
 * Para evoluir o banco, acrescente uma nova migração NO FIM da lista e nunca altere uma
 * que já foi publicada: aparelhos com versões antigas rodam só as que faltam.
 */

import type { DatabaseConnection } from '@/db/connection';

type Migration = (db: DatabaseConnection) => Promise<void>;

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

  // Versão 2: viagens registradas (histórico de gastos).
  // - Dinheiro em centavos INTEIROS, garantido pelo próprio banco com typeof(...) = 'integer'.
  // - Origem e destino só por nome (cópia no momento do registro); nenhuma coordenada.
  // - `exemplo` marca os dados de demonstração, para apagá-los sem tocar nos reais.
  async (db) => {
    await db.execAsync(`
      CREATE TABLE trips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        realizada_em TEXT NOT NULL,
        origem_nome TEXT NOT NULL CHECK (length(origem_nome) > 0),
        destino_nome TEXT NOT NULL CHECK (length(destino_nome) > 0),
        distancia_m INTEGER NOT NULL CHECK (typeof(distancia_m) = 'integer' AND distancia_m >= 0),
        modo TEXT NOT NULL CHECK (modo IN ('carro', 'onibus', 'app_carro', 'app_moto')),
        custo_estimado_centavos INTEGER NOT NULL
          CHECK (typeof(custo_estimado_centavos) = 'integer' AND custo_estimado_centavos >= 0),
        custo_real_centavos INTEGER
          CHECK (custo_real_centavos IS NULL
            OR (typeof(custo_real_centavos) = 'integer' AND custo_real_centavos >= 0)),
        duracao_estimada_s INTEGER NOT NULL
          CHECK (typeof(duracao_estimada_s) = 'integer' AND duracao_estimada_s >= 0),
        economia_estimada_centavos INTEGER NOT NULL
          CHECK (typeof(economia_estimada_centavos) = 'integer' AND economia_estimada_centavos >= 0),
        observacao TEXT,
        exemplo INTEGER NOT NULL DEFAULT 0 CHECK (exemplo IN (0, 1)),
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      );
      CREATE INDEX trips_realizada_em ON trips (realizada_em);
    `);
  },

  // Versão 3: locais de exemplo (dados de demonstração), marcados como as viagens de exemplo
  // para serem apagados sem tocar nos locais reais.
  async (db) => {
    await db.execAsync(`
      ALTER TABLE places ADD COLUMN exemplo INTEGER NOT NULL DEFAULT 0 CHECK (exemplo IN (0, 1));
    `);
  },

  // Versão 4: cotações vistas nos apps de corrida ("Quanto deu no Uber?").
  // - Sem coordenadas: a rota é identificada pela distância e pela duração sem trânsito.
  // - `horario`: hora local da cotação, em minutos desde a meia-noite.
  // - Dinheiro em centavos INTEIROS, como nas viagens.
  async (db) => {
    await db.execAsync(`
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
    `);
  },

  // Versão 5: calibração das tarifas e cotações de exemplo.
  // - `exemplo`: cotações de demonstração, apagadas com os outros dados de exemplo.
  // - `viagem_s`: tempo de viagem (com trânsito, sem a espera) que a estimativa usou; são os
  //   minutos da fórmula da tarifa. Fica NULL nas cotações antigas, que não o guardavam.
  async (db) => {
    await db.execAsync(`
      ALTER TABLE quotes ADD COLUMN exemplo INTEGER NOT NULL DEFAULT 0 CHECK (exemplo IN (0, 1));
      ALTER TABLE quotes ADD COLUMN viagem_s INTEGER
        CHECK (viagem_s IS NULL OR (typeof(viagem_s) = 'integer' AND viagem_s >= 0));
    `);
  },
];

export const DATABASE_VERSION = MIGRATIONS.length;

/** Versão atual do banco (`PRAGMA user_version`). */
export async function getDatabaseVersion(db: DatabaseConnection): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return row?.user_version ?? 0;
}

/** Roda as migrações pendentes, cada uma em sua própria transação. */
export async function migrateDbIfNeeded(db: DatabaseConnection): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  let version = await getDatabaseVersion(db);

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
