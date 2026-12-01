/** Identificação do app em serviços externos (ex.: Nominatim/OpenStreetMap). */

export const APP_NAME = 'RotaCerta';
export const APP_VERSION = '1.0';

/**
 * Contato do responsável pelo app, enviado no User-Agent das buscas de endereço, como pede a
 * política de uso do Nominatim. Preencha com um e-mail ou URL públicos antes de publicar.
 * Enquanto estiver vazio, o User-Agent identifica só o app e a versão.
 */
export const APP_CONTACT = '';

export const USER_AGENT = APP_CONTACT
  ? `${APP_NAME}/${APP_VERSION} (contato: ${APP_CONTACT})`
  : `${APP_NAME}/${APP_VERSION}`;
