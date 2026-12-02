import { useEffect, useState } from 'react';

import { minutosDoDia } from '@/lib/comparador';

const REFRESH_MS = 30_000;

/** Minuto do dia atual (0 a 1439), atualizado a cada 30 segundos. */
export function useCurrentMinute(): number {
  const [minute, setMinute] = useState(() => minutosDoDia(new Date()));

  useEffect(() => {
    const timer = setInterval(() => setMinute(minutosDoDia(new Date())), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return minute;
}
