# VidWise Mobile

Versão mobile (React Native + Expo SDK 58) do VidWise, **100% no celular**: não precisa
do backend nem de servidor.

- **Análise de canal:** o app chama o Apify direto (`src/lib/servicos.ts`).
- **Assistente IA:** o app chama o Dify direto, com memória da conversa.
- **Banco:** SQLite no próprio aparelho (`src/lib/db.ts`): contas, canais, vídeos, conversas.
- **Login:** e-mail e senha (contas locais, senha com hash + sal) ou Google.
  Cada conta existe só no aparelho em que foi criada.

> ⚠️ As chaves do Apify e do Dify ficam **dentro do APK** (variáveis `EXPO_PUBLIC_` do
> `mobile/.env`). Quem tiver o arquivo consegue extraí-las e gastar seu crédito.
> Distribua só para pessoas de confiança. Se uma chave vazar, gere outra no Apify/Dify.

## Telas

| Tela | Equivale a | Arquivo |
|---|---|---|
| Boas-vindas | `homepage.html` | `src/app/welcome.tsx` |
| Entrar / Criar conta / Google | modal da homepage | `src/app/auth.tsx` |
| Painel: busca, canal, métricas, vídeos, assistente | `index.html` + `js/app.js` | `src/app/(app)/dashboard.tsx` |
| Histórico de conversas | *novo* | `src/app/(app)/historico.tsx` |
| Conversa (ler e continuar) | *novo* | `src/app/(app)/conversa/[id].tsx` |

O painel mostra só dados reais do canal analisado. Os gráficos de crescimento, horários
de pico, faixa etária, gênero e geografia foram removidos (no site e no app): eram dados
de exemplo, porque o scraper não fornece essas informações.

## Configuração

Copie `.env.example` para `.env` e preencha as chaves (o `.env` não vai para o git).

## Testar no celular (Expo Go)

```bash
cd mobile
npm install            # só na primeira vez
npx expo start         # ou: npx expo start --tunnel  (se o QR não conectar)
```

No Android, leia o QR **pelo app Expo Go** ("Scan QR code"); no iPhone, pela câmera.
Tudo funciona no Expo Go **exceto o login com Google** (use e-mail e senha).

Se o PC tiver várias placas de rede (VPN, VirtualBox), force o IP do Wi-Fi:

```powershell
$env:REACT_NATIVE_PACKAGER_HOSTNAME = "192.168.15.5"; npx expo start --clear
```

## Gerar APK de teste e AAB do Google Play (no PC)

Já configurado neste PC (Android SDK em `D:\android-sdk`, CMake 3.31.6 em `ANDROID_CMAKE_DIR`,
chave de upload em `D:\vidwise-chaves\vidwise-play-upload.jks`, senhas em `C:\Users\Ed\.gradle\gradle.properties`).

O app já existe no Google Play com o pacote **`vidwise.ai.tool`** (primeiro envio feito pelo
projeto Flutter antigo, versionCode 1). Pacote e chave de upload **não podem mudar**.
O plugin `plugins/withAssinaturaRelease.js` faz o release usar a chave de upload sozinho.

Para cada **nova versão**: aumente `android.versionCode` (e `version`) no `app.config.ts`, depois:

```powershell
cd D:\PROJETO_mobile\mobile
npx expo prebuild --platform android --clean --no-install
cd android
.\gradlew.bat bundleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64   # AAB para o Play
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a                     # APK para instalar direto
```

Saídas: `android/app/build/outputs/bundle/release/app-release.aab` e
`android/app/build/outputs/apk/release/app-release.apk`.

## Alternativa: build na nuvem (EAS)

**Na nuvem:**

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview   # gera um .apk instalável
```

O EAS usa uma chave de assinatura própria: copie o SHA-1 dela (`npx eas-cli@latest credentials`)
e crie mais um **ID Android** no Google Cloud com o pacote `br.com.vidwise.app`.

**Local (`npx expo run:android`):** no Windows o build pode falhar com
*"Filename longer than 260 characters"* (limite do `ninja` antigo do CMake 3.22.1).
Para a Play Store é preciso um **AAB de release** (`--profile production` no EAS).

## Comandos

```bash
npm run typecheck              # TypeScript
npx expo-doctor                # diagnóstico do projeto
npx expo export --platform android   # testa o bundle sem aparelho
```
