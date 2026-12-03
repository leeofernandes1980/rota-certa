import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';

import { apagarDadosDeExemplo, contarDadosDeExemplo, gerarDadosDeExemplo } from '@/db/demo-data';

/** Dados de demonstração (viagens e locais de exemplo) ligados ao banco do app. */
export function useDemoData() {
  const db = useSQLiteContext();
  return useMemo(
    () => ({
      contar: () => contarDadosDeExemplo(db),
      gerar: () => gerarDadosDeExemplo(db, new Date()),
      apagar: () => apagarDadosDeExemplo(db),
    }),
    [db]
  );
}
