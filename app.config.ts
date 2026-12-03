import type { ConfigContext, ExpoConfig } from 'expo/config';

// Configuração dinâmica: recebe o app.json já lido e acrescenta o que vem do ambiente.
// A chave do Google Maps nunca fica no repositório: vem da variável GOOGLE_MAPS_API_KEY,
// cadastrada nas variáveis de ambiente do EAS (ambientes "preview" e "production"; veja
// PROJETO.md, "Chave do Google Maps").
//
// - Expo Go: dispensa a chave (o mapa funciona sem ela).
// - App compilado (APK/AAB): sem a chave, o mapa do Android fica em branco.
// - iOS: o app usa o Apple Maps (provedor padrão), que não precisa de chave.
export default ({ config }: ConfigContext): ExpoConfig => {
  const chaveGoogleMaps = process.env.GOOGLE_MAPS_API_KEY;

  return {
    ...config,
    // O app.json define nome e slug; o tipo de `config` os trata como opcionais.
    name: config.name ?? 'Rota Certa',
    slug: config.slug ?? 'rota-certa',
    plugins: [
      ...(config.plugins ?? []),
      ['react-native-maps', chaveGoogleMaps ? { androidGoogleMapsApiKey: chaveGoogleMaps } : {}],
    ],
  };
};
