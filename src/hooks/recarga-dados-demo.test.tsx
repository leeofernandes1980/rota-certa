import { addDatabaseChangeListener, useSQLiteContext, type DatabaseChangeEvent } from 'expo-sqlite';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { act } from 'react';
import { Text } from 'react-native';
// O renderer é fornecido pelo preset jest-expo.
import { createRoot } from 'test-renderer';

import { mudancasNoBanco } from '@/db/avisos';
import type { SQLiteValue } from '@/db/connection';
import { apagarDadosDeExemplo, gerarDadosDeExemplo } from '@/db/demo-data';
import { migrateDbIfNeeded } from '@/db/migrations';
import { createTestConnection } from '@/db/test-connection';
import { usePlaces } from '@/hooks/use-places';
import { useAllQuotes } from '@/hooks/use-quotes';
import { useTrips } from '@/hooks/use-trips';

jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: jest.fn(),
  useSQLiteContext: jest.fn(),
}));

const HOJE = new Date(2026, 11, 15, 12);
const INICIO = new Date(2026, 5, 1);
const FIM = new Date(2027, 0, 1);

function TelasAbertas() {
  const { trips } = useTrips(INICIO, FIM);
  const { places } = usePlaces();
  const { quotes } = useAllQuotes();
  return <Text testID="contagens">{`${trips.length}/${places.length}/${quotes.length}`}</Text>;
}

test('telas abertas descartam leituras anteriores ao commit ao apagar dados de exemplo', async () => {
  const diretorio = mkdtempSync(join(tmpdir(), 'rota-certa-wal-'));
  const caminho = join(diretorio, 'teste.db');
  const sqliteLeitura = new DatabaseSync(caminho);
  const leitura = createTestConnection(sqliteLeitura);
  const escrita = createTestConnection(new DatabaseSync(caminho));
  const telas = createRoot();
  const contagens = () =>
    telas.container.queryAll((no) => no.props.testID === 'contagens')[0].props.children;
  const avisos = jest.fn();
  const pararAvisos = mudancasNoBanco.ouvir(avisos);
  const ouvintes = new Set<(evento: DatabaseChangeEvent) => void>();
  jest.mocked(addDatabaseChangeListener).mockImplementation((ouvir) => {
    ouvintes.add(ouvir);
    return { remove: () => ouvintes.delete(ouvir) };
  });
  jest.mocked(useSQLiteContext).mockReturnValue(leitura as unknown as ReturnType<typeof useSQLiteContext>);

  const iniciouLeitura = Promise.withResolvers<void>();
  const liberarLeitura = Promise.withResolvers<void>();

  try {
    await migrateDbIfNeeded(leitura);
    await act(async () => telas.render(<TelasAbertas />));
    expect(contagens()).toBe('0/0/0');

    leitura.withExclusiveTransactionAsync = escrita.withExclusiveTransactionAsync;
    const gerados = await act(async () => gerarDadosDeExemplo(leitura, HOJE));
    expect(contagens()).toBe(`${gerados.viagens}/${gerados.locais}/${gerados.cotacoes}`);
    avisos.mockClear();

    // O Expo lê a primeira linha e busca as restantes em chamadas nativas separadas. Segura
    // o primeiro cursor aberto durante o COMMIT, mantendo a foto antiga do banco em WAL.
    const consultar = leitura.getAllAsync;
    let segurarViagens = true;
    jest.spyOn(leitura, 'getAllAsync').mockImplementation(async <T,>(sql: string, params: SQLiteValue[]) => {
      if (!segurarViagens || !sql.includes('FROM trips')) return consultar<T>(sql, params);
      segurarViagens = false;
      const cursor = sqliteLeitura.prepare(sql).iterate(...params);
      try {
        const primeira = cursor.next();
        iniciouLeitura.resolve();
        await liberarLeitura.promise;
        return (primeira.done ? [] : [primeira.value, ...cursor]) as T[];
      } finally {
        cursor.return?.();
      }
    });

    const gravar = escrita.runAsync;
    jest.spyOn(escrita, 'runAsync').mockImplementation(async (sql, params) => {
      const resultado = await gravar(sql, params);
      const tabela = /^DELETE FROM (\w+)/.exec(sql)?.[1];
      if (tabela) {
        // Um evento por tabela basta para reproduzir as notificações nativas pré-commit.
        for (const ouvir of ouvintes) {
          ouvir({ databaseName: 'main', databaseFilePath: caminho, tableName: tabela, rowId: 1 });
        }
        if (tabela === 'trips') await iniciouLeitura.promise;
      }
      return resultado;
    });

    await act(async () => {
      expect(await apagarDadosDeExemplo(leitura)).toEqual({
        viagens: gerados.viagens,
        locais: gerados.locais,
        cotacoes: gerados.cotacoes,
      });
    });
    expect(avisos).toHaveBeenCalledTimes(1);
    expect(avisos).toHaveBeenCalledWith(new Set(['trips', 'places', 'quotes']));
    expect(await escrita.getFirstAsync('SELECT COUNT(*) AS total FROM places', [])).toEqual({ total: 0 });
    expect(await leitura.getFirstAsync('SELECT COUNT(*) AS total FROM places', [])).toEqual({ total: 3 });

    await act(async () => liberarLeitura.resolve());
    expect(contagens()).toBe('0/0/0');
  } finally {
    pararAvisos();
    await act(async () => {
      liberarLeitura.resolve();
      telas.unmount();
    });
    jest.restoreAllMocks();
    leitura.close();
    escrita.close();
    unlinkSync(caminho);
    rmdirSync(diretorio);
  }
});
