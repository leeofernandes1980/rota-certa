import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

import { createTripsRepository, type TripsRepository } from '@/db/trips-repository';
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
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Datas como números nas dependências: objetos Date novos a cada render não recarregam nada.
  const inicioMs = inicio.getTime();
  const fimMs = fim.getTime();

  useEffect(() => {
    let active = true;

    function load() {
      repository
        .listarPeriodo(new Date(inicioMs), new Date(fimMs))
        .then((list) => {
          if (!active) return;
          setTrips(list);
          setError(null);
        })
        .catch(() => {
          if (active) setError('Não foi possível carregar suas viagens. Feche e abra o app de novo.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    load();
    const subscription = addDatabaseChangeListener((event) => {
      if (event.tableName === 'trips') load();
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [repository, inicioMs, fimMs]);

  return { trips, loading, error };
}
