/**
 * Atalhos do ônibus para outros apps: linhas no Google Maps e previsão em tempo real no app da
 * cidade. Só abre links: nenhum dado de linhas entra no Rota Certa. Lógica pura: quem chama
 * passa as funções do aparelho (abrir link, abrir app, guardar valor).
 */

import type { AppDeOnibus } from '@/constants/cidades';
import type { Coordinates } from '@/lib/address';
import { isValidCoordinates, type Trajeto } from '@/lib/geo';

// ---------------------------------------------------------------------------
// Google Maps
// ---------------------------------------------------------------------------

/** 6 casas decimais ≈ 0,1 m. */
const COORDINATE_DECIMALS = 6;

/** "latitude,longitude" com ponto decimal (nunca a vírgula do pt-BR), codificado para a URL. */
function toMapsPoint({ latitude, longitude }: Coordinates): string {
  return encodeURIComponent(
    `${latitude.toFixed(COORDINATE_DECIMALS)},${longitude.toFixed(COORDINATE_DECIMALS)}`
  );
}

/**
 * Link documentado do Google Maps em modo transporte público: abre no app, se instalado, ou no
 * navegador. `null` se alguma coordenada for inválida.
 * https://developers.google.com/maps/documentation/urls/get-started#directions-action
 */
export function buildGoogleMapsTransitUrl({ origem, destino }: Trajeto): string | null {
  if (!isValidCoordinates(origem) || !isValidCoordinates(destino)) return null;
  return (
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${toMapsPoint(origem)}&destination=${toMapsPoint(destino)}&travelmode=transit`
  );
}

export const AVISO_GOOGLE_MAPS = 'A origem e o destino serão enviados ao Google Maps.';

const CHAVE_AVISO_GOOGLE_MAPS = 'aviso-google-maps.v1';

/** Armazenamento de chave e valor (expo-sqlite/kv-store no app). */
export type Armazenamento = {
  getItemAsync(chave: string): Promise<string | null>;
  setItemAsync(chave: string, valor: string): Promise<void>;
};

export type AbrirGoogleMaps = {
  url: string;
  armazenamento: Armazenamento;
  /** Mostra o aviso e devolve se o usuário quis continuar. */
  confirmar: (aviso: string) => Promise<boolean>;
  abrirUrl: (url: string) => Promise<unknown>;
};

/**
 * Abre o Google Maps. Antes da primeira vez, avisa que a origem e o destino serão enviados; o
 * aviso só não volta depois que o usuário aceitar. Devolve se abriu.
 */
export async function abrirGoogleMaps({
  url,
  armazenamento,
  confirmar,
  abrirUrl,
}: AbrirGoogleMaps): Promise<boolean> {
  // Sem conseguir ler, avisa de novo: é melhor repetir o aviso que enviar sem avisar.
  const aceito = await armazenamento.getItemAsync(CHAVE_AVISO_GOOGLE_MAPS).catch(() => null);
  if (!aceito) {
    if (!(await confirmar(AVISO_GOOGLE_MAPS))) return false;
    // Se não salvar, o aviso só aparece de novo na próxima vez.
    await armazenamento.setItemAsync(CHAVE_AVISO_GOOGLE_MAPS, 'aceito').catch(() => {});
  }
  await abrirUrl(url);
  return true;
}

// ---------------------------------------------------------------------------
// App de previsão
// ---------------------------------------------------------------------------

/** Página do app na loja do aparelho. */
export function paginaNaLoja(app: AppDeOnibus, plataforma: string): string {
  return plataforma === 'ios'
    ? `https://apps.apple.com/br/app/id${app.appStoreId}`
    : `https://play.google.com/store/apps/details?id=${app.androidPackage}`;
}

export type AbrirAppDeOnibus = {
  app: AppDeOnibus;
  plataforma: string;
  /** Abre um app Android pelo pacote; lança erro se não conseguir. */
  abrirPacote: (pacote: string) => void;
  abrirUrl: (url: string) => Promise<unknown>;
};

/**
 * Abre o app de previsão ou a página dele na loja.
 *
 * No Android, o app é aberto pelo pacote; se não estiver instalado (ou visível para este app),
 * abre a loja. No iOS só dá para abrir outro app por um link próprio dele, e o Cadê Meu Ônibus
 * não publica nenhum: abre a App Store, que mostra "Abrir" quando o app está instalado.
 */
export async function abrirAppDeOnibus({
  app,
  plataforma,
  abrirPacote,
  abrirUrl,
}: AbrirAppDeOnibus): Promise<'app' | 'loja'> {
  if (plataforma === 'android') {
    try {
      abrirPacote(app.androidPackage);
      return 'app';
    } catch {
      // Não instalado: cai na loja.
    }
  }
  await abrirUrl(paginaNaLoja(app, plataforma));
  return 'loja';
}
