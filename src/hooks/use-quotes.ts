import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

import { createQuotesRepository, type QuotesRepository } from '@/db/quotes-repository';
import { useCurrentMinute } from '@/hooks/use-current-minute';
import type { Quote, RotaDaCotacao } from '@/lib/cotacoes';

/** Repositório de cotações ligado ao banco do app. */
export function useQuotesRepository(): QuotesRepository {
  const db = useSQLiteContext();
  return useMemo(() => createQuotesRepository(db), [db]);
}

/**
 * Cotações da rota nos últimos 15 minutos, mais novas primeiro. Recarrega quando a tabela muda
 * e a cada minuto, para as antigas saírem sozinhas. Se a leitura falhar, fica sem cotações: elas
 * são um complemento da estimativa, não vale interromper a tela.
 */
export function useRecentQuotes({ distanciaM, duracaoS }: RotaDaCotacao): Quote[] {
  const repository = useQuotesRepository();
  const minuto = useCurrentMinute();
  const [quotes, setQuotes] = useState<Quote[]>([]);

  useEffect(() => {
    let active = true;

    function load() {
      repository
        .listarRecentes({ distanciaM, duracaoS })
        .then((list) => {
          if (active) setQuotes(list);
        })
        .catch(() => {
          if (active) setQuotes([]);
        });
    }

    load();
    const subscription = addDatabaseChangeListener((event) => {
      if (event.tableName === 'quotes') load();
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [repository, distanciaM, duracaoS, minuto]);

  return quotes;
}
