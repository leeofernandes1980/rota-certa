import { useState } from 'react';

import { createSingleFlight, type SingleFlight } from '@/lib/single-flight';

/**
 * Trava de "uma execução por vez" para botões como Salvar. `busy` serve para desabilitar o
 * botão; a trava em si é síncrona e já bloqueia o segundo toque antes do próximo render.
 */
export function useSingleFlight(): { busy: boolean; run: SingleFlight['run'] } {
  const [busy, setBusy] = useState(false);
  const [flight] = useState(() => createSingleFlight(setBusy));
  return { busy, run: flight.run };
}
