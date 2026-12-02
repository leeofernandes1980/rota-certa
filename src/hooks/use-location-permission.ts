import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  getLocationPermission,
  requestLocationPermission,
  type LocationPermission,
} from '@/lib/location';

/**
 * Permissão de localização, conferida sem pedir nada ao usuário. É conferida de novo quando a
 * tela volta a ficar visível e quando o app volta ao primeiro plano (ex.: depois de o usuário
 * mudar a permissão nas configurações do aparelho).
 *
 * `permission` é `null` enquanto a primeira consulta não termina.
 */
export function useLocationPermission(): {
  permission: LocationPermission | null;
  /** Mostra o pedido de permissão do sistema (se ainda puder) e atualiza a situação. */
  request: () => Promise<void>;
} {
  const [permission, setPermission] = useState<LocationPermission | null>(null);

  const refresh = useCallback(() => {
    getLocationPermission()
      .then(setPermission)
      .catch(() => {
        // Sem resposta do sistema: mantém a última situação conhecida.
      });
  }, []);

  useFocusEffect(refresh);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const request = useCallback(async () => {
    await requestLocationPermission().catch(() => false);
    refresh();
  }, [refresh]);

  return { permission, request };
}
