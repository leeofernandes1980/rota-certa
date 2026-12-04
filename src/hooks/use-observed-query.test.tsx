import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { act } from 'react';
import { Text } from 'react-native';
// O renderer é fornecido pelo preset jest-expo.
import { createRoot } from 'test-renderer';

import { mudancasNoBanco, type TabelaObservada } from '@/db/avisos';
import { useObservedQuery } from '@/hooks/use-observed-query';

jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: jest.fn(),
  useSQLiteContext: jest.fn(),
}));

function Tela({
  testID,
  tabela,
  consultar,
}: {
  testID: string;
  tabela: TabelaObservada;
  consultar: () => Promise<string[]>;
}) {
  const { rows, loading, failed } = useObservedQuery(tabela, consultar);
  const estado = loading ? 'carregando' : failed ? 'erro' : rows.join(',');
  return <Text testID={testID}>{estado}</Text>;
}

describe('fila de leituras (useObservedQuery)', () => {
  beforeEach(() => {
    jest.mocked(addDatabaseChangeListener).mockReturnValue({ remove: jest.fn() });
    // As duas telas usam a mesma conexão, então dividem a mesma fila.
    jest.mocked(useSQLiteContext).mockReturnValue({} as ReturnType<typeof useSQLiteContext>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('uma leitura que lança exceção não bloqueia as seguintes e o erro chega só ao assinante dela', async () => {
    const telas = createRoot();
    const texto = (testID: string) =>
      telas.container.queryAll((no) => no.props.testID === testID)[0].props.children;

    const leituraDeViagens = Promise.withResolvers<string[]>();
    const ordem: string[] = [];
    const consultarViagens = jest
      .fn<Promise<string[]>, []>()
      .mockImplementationOnce(() => {
        ordem.push('viagens');
        return leituraDeViagens.promise;
      })
      .mockImplementation(async () => {
        ordem.push('viagens de novo');
        return ['viagem 1'];
      });
    const consultarLocais = jest.fn(async () => {
      ordem.push('locais');
      return ['Casa'];
    });

    try {
      await act(async () =>
        telas.render(
          <>
            <Tela testID="viagens" tabela="trips" consultar={consultarViagens} />
            <Tela testID="locais" tabela="places" consultar={consultarLocais} />
          </>
        )
      );
      // A leitura de locais espera na fila a de viagens, que ainda não terminou.
      expect(ordem).toEqual(['viagens']);
      expect(texto('viagens')).toBe('carregando');
      expect(texto('locais')).toBe('carregando');

      await act(async () => leituraDeViagens.reject(new Error('disco cheio')));

      // A exceção não trava a fila: a leitura seguinte roda e publica normalmente.
      expect(ordem).toEqual(['viagens', 'locais']);
      expect(texto('viagens')).toBe('erro');
      expect(texto('locais')).toBe('Casa');

      // Depois do erro, a fila continua servindo: uma nova recarga das viagens dá certo.
      await act(async () => mudancasNoBanco.avisar(['trips']));
      expect(ordem).toEqual(['viagens', 'locais', 'viagens de novo']);
      expect(texto('viagens')).toBe('viagem 1');
      expect(texto('locais')).toBe('Casa');
      expect(consultarLocais).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => telas.unmount());
    }
  });
});
