// Plugin do Expo: configura o projeto Android gerado pelo "npx expo prebuild".
// Como a pasta android/ é recriada a cada prebuild, estas mudanças ficam aqui
// (e não editadas à mão no build.gradle).
//
// 1) Assinatura de release com a CHAVE DE UPLOAD do Google Play.
//    As senhas NÃO ficam no projeto: vêm de C:\Users\<voce>\.gradle\gradle.properties
//      VIDWISE_UPLOAD_STORE_FILE, VIDWISE_UPLOAD_KEY_ALIAS,
//      VIDWISE_UPLOAD_STORE_PASSWORD, VIDWISE_UPLOAD_KEY_PASSWORD
//    Sem essas propriedades, o release continua assinado com a chave de debug
//    (serve para testar no celular, mas o Play Console recusa).
//
// 2) CMake mais novo (variável de ambiente ANDROID_CMAKE_DIR): o ninja do CMake 3.22.1
//    não aceita caminhos com mais de 260 caracteres no Windows e o build quebra.

const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const MARCA = '// vidwise: assinatura de release';

function aplicarAssinatura(gradle) {
  if (gradle.includes(MARCA)) return gradle;

  const configRelease = `
        ${MARCA}
        release {
            if (project.hasProperty('VIDWISE_UPLOAD_STORE_FILE')) {
                storeFile file(VIDWISE_UPLOAD_STORE_FILE)
                storePassword VIDWISE_UPLOAD_STORE_PASSWORD
                keyAlias VIDWISE_UPLOAD_KEY_ALIAS
                keyPassword VIDWISE_UPLOAD_KEY_PASSWORD
            }
        }`;

  // adiciona "release" dentro de signingConfigs { ... } (logo depois do bloco debug)
  const reSigning = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!reSigning.test(gradle)) throw new Error('withAssinaturaRelease: bloco signingConfigs não encontrado no build.gradle');
  gradle = gradle.replace(reSigning, `$1${configRelease}`);

  // no buildType release, usa a chave de upload quando ela estiver configurada
  const reBuildTypeRelease = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!reBuildTypeRelease.test(gradle)) throw new Error('withAssinaturaRelease: buildType release não encontrado no build.gradle');
  gradle = gradle.replace(
    reBuildTypeRelease,
    `$1signingConfig project.hasProperty('VIDWISE_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`
  );
  return gradle;
}

module.exports = function withAssinaturaRelease(config) {
  config = withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = aplicarAssinatura(cfg.modResults.contents);
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const cmakeDir = (process.env.ANDROID_CMAKE_DIR || '').trim();
      if (cmakeDir) {
        const arquivo = path.join(cfg.modRequest.platformProjectRoot, 'local.properties');
        let conteudo = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : '';
        conteudo = conteudo.replace(/^cmake\.dir=.*\n?/m, '');
        // barras normais: no .properties a barra invertida é caractere de escape
        conteudo += `${conteudo && !conteudo.endsWith('\n') ? '\n' : ''}cmake.dir=${cmakeDir.replace(/\\/g, '/')}\n`;
        fs.writeFileSync(arquivo, conteudo);
      }
      return cfg;
    },
  ]);

  return config;
};
