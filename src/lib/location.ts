/**
 * Localização do aparelho (expo-location): permissão em primeiro plano, posição atual e
 * conversão em endereço.
 */

import * as Location from 'expo-location';
import { Linking } from 'react-native';

import {
  formatCoordinates,
  formatDeviceAddress,
  type Coordinates,
} from '@/lib/address';

const POSITION_TIMEOUT_MS = 15_000;
const LAST_KNOWN_MAX_AGE_MS = 10 * 60_000;

export type LocationErrorCode = 'permission-denied' | 'services-disabled' | 'unavailable';

const ERROR_MESSAGES: Record<LocationErrorCode, string> = {
  'permission-denied':
    'O Rota Certa não tem permissão para ver sua localização. Você pode permitir nas configurações do aparelho ou buscar o endereço pelo nome.',
  'services-disabled':
    'A localização do aparelho está desligada. Ative-a nas configurações e tente de novo, ou busque o endereço pelo nome.',
  unavailable:
    'Não foi possível descobrir onde você está agora. Tente de novo ou busque o endereço pelo nome.',
};

export class LocationError extends Error {
  readonly code: LocationErrorCode;

  constructor(code: LocationErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'LocationError';
    this.code = code;
  }

  /** Se faz sentido oferecer o botão "Abrir configurações". */
  get canOpenSettings(): boolean {
    return this.code !== 'unavailable';
  }
}

export type CurrentLocation = Coordinates & {
  /** Endereço legível da posição, ou as coordenadas se não houver endereço. */
  endereco: string;
};

export type LocationPermission = {
  status: 'granted' | 'denied' | 'undetermined';
  /** Se o sistema ainda mostra o pedido de permissão (senão, só pelas configurações). */
  canAskAgain: boolean;
};

/** Situação da permissão de localização, sem pedir nada ao usuário. */
export async function getLocationPermission(): Promise<LocationPermission> {
  const { granted, status, canAskAgain } = await Location.getForegroundPermissionsAsync();
  return {
    status: granted
      ? 'granted'
      : status === Location.PermissionStatus.DENIED
        ? 'denied'
        : 'undetermined',
    canAskAgain,
  };
}

/** Pede a permissão de localização em primeiro plano, se ainda não foi concedida. */
export async function requestLocationPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const response = await Location.requestForegroundPermissionsAsync();
  return response.granted;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/** Posição atual do aparelho. Pede permissão se preciso e lança `LocationError` se falhar. */
export async function getCurrentPosition(): Promise<Coordinates> {
  if (!(await requestLocationPermission())) {
    throw new LocationError('permission-denied');
  }

  let position: Location.LocationObject | null = null;
  try {
    position = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      POSITION_TIMEOUT_MS
    );
  } catch {
    // Sem sinal a tempo: tenta a última posição conhecida, se for recente.
    position = await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }).catch(
      () => null
    );
  }

  if (!position) {
    const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
    throw new LocationError(servicesEnabled ? 'unavailable' : 'services-disabled');
  }

  return { latitude: position.coords.latitude, longitude: position.coords.longitude };
}

/** Converte coordenadas em endereço com o geocodificador do aparelho. */
export async function describeCoordinates(coordinates: Coordinates): Promise<string> {
  try {
    const [address] = await Location.reverseGeocodeAsync(coordinates);
    const text = address ? formatDeviceAddress(address) : null;
    if (text) return text;
  } catch {
    // Sem endereço (sem internet ou falha do geocodificador): cai nas coordenadas.
  }
  return `Localização aproximada (${formatCoordinates(coordinates)})`;
}

/** Posição atual já convertida em endereço. */
export async function getCurrentLocation(): Promise<CurrentLocation> {
  const coordinates = await getCurrentPosition();
  const endereco = await describeCoordinates(coordinates);
  return { ...coordinates, endereco };
}

/**
 * Última posição conhecida, sem pedir permissão nem ligar o GPS. Serve para priorizar
 * resultados próximos na busca de endereço. Retorna `null` se não houver.
 */
export async function getKnownPosition(): Promise<Coordinates | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const position = await Location.getLastKnownPositionAsync({ maxAge: 60 * 60_000 });
    return position
      ? { latitude: position.coords.latitude, longitude: position.coords.longitude }
      : null;
  } catch {
    return null;
  }
}

/** Abre a tela de configurações do app no sistema. */
export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}
