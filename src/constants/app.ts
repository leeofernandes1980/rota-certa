/** Identificação do app em serviços externos (ex.: Nominatim/OpenStreetMap). */

import { mostrarDadosDeDemonstracao } from '@/lib/demo-mode';

export const APP_NAME = 'RotaCerta';
export const APP_VERSION = '1.0';

/**
 * Contato do responsável pelo app, enviado no User-Agent das buscas de endereço, como pede a
 * política de uso do Nominatim. Se ficar vazio, o User-Agent identifica só o app e a versão.
 */
export const APP_CONTACT = 'https://github.com/leeofernandes1980';

/** Política de privacidade: docs/privacidade.md, vista no próprio GitHub. */
export const URL_POLITICA_PRIVACIDADE =
  'https://github.com/leeofernandes1980/rota-certa/blob/main/docs/privacidade.md';

export const USER_AGENT = APP_CONTACT
  ? `${APP_NAME}/${APP_VERSION} (contato: ${APP_CONTACT})`
  : `${APP_NAME}/${APP_VERSION}`;

/**
 * Mostra "Dados de demonstração" nos Ajustes: em desenvolvimento ou no APK de vitrine, com
 * `EXPO_PUBLIC_MODO_DEMO=true` no ambiente `preview` do EAS. A variável precisa ser lida assim,
 * por extenso, para o Expo substituí-la no bundle.
 */
export const MOSTRAR_DADOS_DE_DEMONSTRACAO = mostrarDadosDeDemonstracao(
  __DEV__,
  process.env.EXPO_PUBLIC_MODO_DEMO
);
