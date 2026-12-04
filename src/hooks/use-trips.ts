import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo } from 'react';

import { createTripsRepository, type TripsRepository } from '@/db/trips-repository';
import { useObservedQuery } from '@/hooks/use-observed-query';
import type { Trip } from '@/lib/trips';

/** Repositório de viagens ligado ao banco do app. */
export function useTripsRepository(): TripsRepository {
  const db = useSQLiteContext();
  return useMemo(() => createTripsRepository(db), [db]);
}

/**
 * Viagens com `inicio <= realizadaEm < fim`, atualizadas sozinhas sempre que a tabela `trips`
 * muda (inclusive por outra tela, como o modal de registrar viagem).
 */
export function useTrips(
  inicio: Date,
  fim: Date
): { trips: Trip[]; loading: boolean; error: string | null } {
  const repository = useTripsRepository();
  // Datas como números nas dependências: objetos Date novos a cada render não recarregam nada.
  const inicioMs = inicio.getTime();
  const fimMs = fim.getTime();
  const consultar = useCallback(
    () => repository.listarPeriodo(new Date(inicioMs), new Date(fimMs)),
    [repository, inicioMs, fimMs]
  );
  const { rows: trips, loading, failed } = useObservedQuery('trips', consultar);
  const error = failed ? 'Não foi possível carregar suas viagens. Feche e abra o app de novo.' : null;
  return { trips, loading, error };
}
