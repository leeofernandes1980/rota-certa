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

/**
 * Todas as cotações, mais novas primeiro, atualizadas sozinhas quando a tabela muda (inclusive
 * por outra tela, como o modal de editar o valor).
 */
export function useAllQuotes(): { quotes: Quote[]; loading: boolean; error: string | null } {
  const repository = useQuotesRepository();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    function load() {
      repository
        .listarTodas()
        .then((list) => {
          if (!active) return;
          setQuotes(list);
          setError(null);
        })
        .catch(() => {
          if (active) setError('Não foi possível carregar suas cotações. Feche e abra o app de novo.');
        })
        .finally(() => {
          if (active) setLoading(false);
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
  }, [repository]);

  return { quotes, loading, error };
}
