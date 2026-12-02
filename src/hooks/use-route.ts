import { useEffect, useMemo, useState } from 'react';

import type { Coordinates } from '@/lib/address';
import { getCurrentPosition, LocationError, type LocationErrorCode } from '@/lib/location';
import type { RouteTarget } from '@/lib/route-endpoints';
import { routeProvider, RoutingError, type Rota } from '@/lib/routing';

type RoutePoints = {
  /** Coordenadas já conhecidas da origem e do destino (para o mapa). */
  origem: Coordinates | null;
  destino: Coordinates | null;
};

export type RouteState = RoutePoints &
  (
    | { status: 'locating' }
    | { status: 'loading' }
    | { status: 'ready'; rota: Rota }
    | { status: 'error'; message: string; canOpenSettings: boolean }
  );

/** Mensagens de localização no contexto da rota: a saída é voltar e escolher outra origem. */
const LOCATION_MESSAGES: Record<LocationErrorCode, string> = {
  'permission-denied':
    'O Rota Certa não tem permissão para ver sua localização. Permita o acesso nas configurações do aparelho ou volte e escolha um local salvo como origem.',
  'services-disabled':
    'A localização do aparelho está desligada. Ative-a e tente de novo, ou volte e escolha um local salvo como origem.',
  unavailable:
    'Não foi possível descobrir onde você está agora. Tente de novo ou volte e escolha um local salvo como origem.',
};

function describeError(error: unknown): { message: string; canOpenSettings: boolean } {
  if (error instanceof LocationError) {
    return { message: LOCATION_MESSAGES[error.code], canOpenSettings: error.canOpenSettings };
  }
  if (error instanceof RoutingError) {
    return { message: error.message, canOpenSettings: false };
  }
  return { message: 'Não foi possível calcular a rota agora. Tente de novo.', canOpenSettings: false };
}

function fixedPoint(target: RouteTarget): Coordinates | null {
  return target.tipo === 'ponto' ? { latitude: target.latitude, longitude: target.longitude } : null;
}

function locate(target: RouteTarget): Promise<Coordinates> {
  const point = fixedPoint(target);
  return point ? Promise.resolve(point) : getCurrentPosition();
}

function targetKey(target: RouteTarget): string {
  return target.tipo === 'atual' ? 'atual' : `${target.latitude},${target.longitude}`;
}

/**
 * Calcula a rota de carro entre dois pontos, obtendo antes a localização atual se algum deles
 * for "Minha localização". `retry` refaz tudo (inclusive a localização).
 */
export function useRoute(
  origem: RouteTarget,
  destino: RouteTarget
): RouteState & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: RouteState } | null>(null);
  const key = `${attempt}|${targetKey(origem)}|${targetKey(destino)}`;

  // Estado até a primeira resposta desta tentativa: os pontos fixos já aparecem no mapa.
  const initialState = useMemo<RouteState>(() => {
    const points = { origem: fixedPoint(origem), destino: fixedPoint(destino) };
    const needsLocation = origem.tipo === 'atual' || destino.tipo === 'atual';
    return needsLocation ? { status: 'locating', ...points } : { status: 'loading', ...points };
  }, [origem, destino]);

  useEffect(() => {
    let active = true;
    const update = (state: RouteState) => {
      if (active) setResult({ key, state });
    };

    async function run() {
      let points: RoutePoints = { origem: fixedPoint(origem), destino: fixedPoint(destino) };
      try {
        const [from, to] = await Promise.all([locate(origem), locate(destino)]);
        points = { origem: from, destino: to };
        update({ status: 'loading', ...points });
        const rota = await routeProvider.calcularRota(from, to);
        update({ status: 'ready', ...points, rota });
      } catch (error) {
        update({ status: 'error', ...points, ...describeError(error) });
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, [key, origem, destino]);

  const state = result?.key === key ? result.state : initialState;
  return { ...state, retry: () => setAttempt((current) => current + 1) };
}
