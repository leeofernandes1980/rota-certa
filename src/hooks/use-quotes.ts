import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo } from 'react';

import { createQuotesRepository, type QuotesRepository } from '@/db/quotes-repository';
import { useCurrentMinute } from '@/hooks/use-current-minute';
import { useObservedQuery } from '@/hooks/use-observed-query';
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
  const consultar = useCallback(
    () => repository.listarRecentes({ distanciaM, duracaoS }),
    [repository, distanciaM, duracaoS]
  );
  const { rows, failed } = useObservedQuery('quotes', consultar, minuto);
  return failed ? [] : rows;
}

/**
 * Todas as cotações, mais novas primeiro, atualizadas sozinhas quando a tabela muda (inclusive
 * por outra tela, como o modal de editar o valor).
 */
export function useAllQuotes(): { quotes: Quote[]; loading: boolean; error: string | null } {
  const repository = useQuotesRepository();
  const consultar = useCallback(() => repository.listarTodas(), [repository]);
  const { rows: quotes, loading, failed } = useObservedQuery('quotes', consultar);
  const error = failed ? 'Não foi possível carregar suas cotações. Feche e abra o app de novo.' : null;
  return { quotes, loading, error };
}
