import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import type { TabelaObservada } from '@/db/avisos';
import type { DatabaseConnection } from '@/db/connection';
import { ouvirTabela } from '@/db/ouvir-tabela';

// Em WAL, um SELECT ainda aberto pode manter o snapshot antigo para outros SELECTs na
// mesma conexão, mesmo após o commit da escrita em outra conexão. A fila é por conexão,
// não por tabela, para só começar a releitura após fechar o cursor anterior.
const filaDeLeituras = new WeakMap<DatabaseConnection, Promise<void>>();

export function useObservedQuery<T>(
  tabela: TabelaObservada,
  consultar: () => Promise<T[]>,
  chaveDeRecarga?: number
): { rows: T[]; loading: boolean; failed: boolean } {
  const db = useSQLiteContext();
  const [estado, setEstado] = useState<{ rows: T[]; loading: boolean; failed: boolean }>({
    rows: [],
    loading: true,
    failed: false,
  });

  useEffect(() => {
    let ativa = true;
    let ultimaLeitura = 0;

    function recarregar() {
      if (!ativa) return;
      const id = ++ultimaLeitura;
      const vigente = () => ativa && id === ultimaLeitura;
      const anterior = filaDeLeituras.get(db) ?? Promise.resolve();
      const proxima = anterior.then(async () => {
        if (!vigente()) return;
        try {
          const rows = await consultar();
          if (vigente()) setEstado({ rows, loading: false, failed: false });
        } catch {
          if (vigente()) setEstado((estado) => ({ ...estado, loading: false, failed: true }));
        }
      });
      filaDeLeituras.set(db, proxima);
    }

    const parar = ouvirTabela(tabela, recarregar);
    recarregar();
    return () => {
      ativa = false;
      parar();
    };
  }, [db, tabela, consultar, chaveDeRecarga]);

  return estado;
}
