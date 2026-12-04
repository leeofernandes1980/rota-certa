import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo } from 'react';

import { createPlacesRepository, type PlacesRepository } from '@/db/places-repository';
import { useObservedQuery } from '@/hooks/use-observed-query';
import type { Place } from '@/lib/places';

/** Repositório de locais ligado ao banco do app. */
export function usePlacesRepository(): PlacesRepository {
  const db = useSQLiteContext();
  return useMemo(() => createPlacesRepository(db), [db]);
}

/**
 * Lista de locais salvos, atualizada sozinha sempre que a tabela `places` muda
 * (inclusive por outra tela, como o modal de novo local).
 */
export function usePlaces(): { places: Place[]; loading: boolean; error: string | null } {
  const repository = usePlacesRepository();
  const consultar = useCallback(() => repository.listar(), [repository]);
  const { rows: places, loading, failed } = useObservedQuery('places', consultar);
  const error = failed ? 'Não foi possível carregar seus locais. Feche e abra o app de novo.' : null;
  return { places, loading, error };
}
