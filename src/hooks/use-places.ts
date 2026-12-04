import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

import { ouvirTabela } from '@/db/ouvir-tabela';
import { createPlacesRepository, type PlacesRepository } from '@/db/places-repository';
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
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    function load() {
      repository
        .listar()
        .then((list) => {
          if (!active) return;
          setPlaces(list);
          setError(null);
        })
        .catch(() => {
          if (active) setError('Não foi possível carregar seus locais. Feche e abra o app de novo.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    load();
    const pararDeOuvir = ouvirTabela('places', load);

    return () => {
      active = false;
      pararDeOuvir();
    };
  }, [repository]);

  return { places, loading, error };
}
