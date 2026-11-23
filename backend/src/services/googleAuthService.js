const { OAuth2Client } = require('google-auth-library');
const { ErroUsuario } = require('./usuariosService');

// Login com Google: o site (Google Identity Services) e o app (expo-auth-session)
// recebem um "ID token" assinado pelo Google. Aqui conferimos a assinatura e se o
// token foi emitido para um dos nossos Client IDs, antes de confiar no e-mail dele.
//
// Configure no .env (veja .env.example):
//   GOOGLE_CLIENT_ID          -> Client ID do tipo "Aplicativo da Web" (site e app)
//   GOOGLE_ANDROID_CLIENT_ID  -> opcional, Client ID do tipo "Android"
//   GOOGLE_IOS_CLIENT_ID      -> opcional, Client ID do tipo "iOS"

const client = new OAuth2Client();

function lerId(nome) {
    return (process.env[nome] || '').trim();
}

function clientIds() {
    return {
        web: lerId('GOOGLE_CLIENT_ID'),
        android: lerId('GOOGLE_ANDROID_CLIENT_ID'),
        ios: lerId('GOOGLE_IOS_CLIENT_ID'),
    };
}

function googleConfigurado() {
    return !!clientIds().web;
}

async function verificarTokenGoogle(idToken) {
    const audiencias = Object.values(clientIds()).filter(Boolean);
    if (!googleConfigurado()) {
        throw new ErroUsuario('GOOGLE_NAO_CONFIGURADO', 'O login com Google ainda não foi configurado no servidor.', 503);
    }
    if (!idToken || typeof idToken !== 'string' || idToken.length > 4096) {
        throw new ErroUsuario('GOOGLE_TOKEN_INVALIDO', 'Não recebemos a confirmação do Google. Tente novamente.', 400);
    }
    try {
        const ticket = await client.verifyIdToken({ idToken, audience: audiencias });
        return ticket.getPayload();
    } catch (err) {
        console.error('Falha ao verificar token do Google:', err.message);
        throw new ErroUsuario('GOOGLE_TOKEN_INVALIDO', 'Não foi possível confirmar seu login com o Google. Tente novamente.', 401);
    }
}

module.exports = { verificarTokenGoogle, googleConfigurado, clientIds };
