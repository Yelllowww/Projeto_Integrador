import type { ExpoConfig } from 'expo/config';

// Configuração do app VidWise (substitui o app.json).
// Usamos app.config.ts para ligar o plugin do Google Sign-In só quando o
// esquema de URL do iOS estiver definido (sem ele o build de iOS falharia).
//
// Variáveis lidas na hora do build (arquivo mobile/.env, veja .env.example):
//   EXPO_PUBLIC_API_URL      -> endereço do backend (ex.: http://192.168.15.5:3001)
//   GOOGLE_IOS_URL_SCHEME    -> "com.googleusercontent.apps.XXXX" (Client ID iOS invertido)

const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME?.trim();

const plugins: NonNullable<ExpoConfig['plugins']> = [
  'expo-router',
  'expo-secure-store',
  'expo-font',
  './plugins/withAssinaturaRelease', // chave de upload do Google Play + CMake novo
  ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 200, resizeMode: 'contain', backgroundColor: '#ffffff' }],
];
// No Android o Google Sign-In não precisa de plugin (basta o SHA-1 no Google Cloud).
// No iOS ele precisa do esquema de URL; sem ele, o plugin não é aplicado.
if (iosUrlScheme) {
  plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
}

const config: ExpoConfig = {
  name: 'VidWise',
  slug: 'vidwise',
  version: '1.0.2',
  scheme: 'vidwise',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'br.com.vidwise.app',
    // O backend roda em http na rede local durante o desenvolvimento
    infoPlist: { NSAppTransportSecurity: { NSAllowsArbitraryLoads: true } },
  },
  android: {
    // Pacote do app já publicado no Google Play (veio do projeto Flutter antigo).
    // NÃO pode mudar: o Play só aceita atualizações com o mesmo pacote e a mesma chave de upload.
    package: 'vidwise.ai.tool',
    // AUMENTE a cada envio ao Google Play (o Play recusa versionCode repetido).
    // 1 = versão enviada pelo projeto Flutter antigo.
    versionCode: 3,
    adaptiveIcon: {
      backgroundColor: '#ffffff',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins,
  experiments: {
    typedRoutes: true,
  },
};

export default config;
