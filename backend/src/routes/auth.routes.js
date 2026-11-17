const express = require('express');
const verificarAutenticacao = require('../middlewares/auth');
const { ErroUsuario, cadastrar, autenticar, entrarComGoogle, buscarUsuario } = require('../services/usuariosService');
const { verificarTokenGoogle, clientIds } = require('../services/googleAuthService');
const { criarToken, revogarToken } = require('../services/tokenService');

const router = express.Router();

// Troca o id da sessão no login (evita "session fixation") e marca o usuário como logado.
function iniciarSessao(req, usuarioId) {
    return new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
            if (err) return reject(err);
            req.session.logado = true;
            req.session.usuario_id = usuarioId;
            req.session.save((err2) => (err2 ? reject(err2) : resolve()));
        });
    });
}

function responderErroJson(res, err, contexto) {
    if (err instanceof ErroUsuario) {
        return res.status(err.http).json({ ok: false, codigo: err.codigo, erro: err.message });
    }
    console.error(`Erro em ${contexto}:`, err.message);
    return res.status(500).json({ ok: false, codigo: 'ERRO_SERVIDOR', erro: 'Erro no servidor. Tente novamente em instantes.' });
}

// =========================================================
// SITE (formulários HTML + cookie de sessão)
// =========================================================

// Antes: erro de e-mail repetido ou sem senha aparecia como página crua
// ("Erro ao cadastrar: SQLITE_CONSTRAINT..."). Agora volta para a homepage com um código,
// e a própria página mostra a mensagem certa.
router.post('/cadastrar', async (req, res) => {
    try {
        await cadastrar(req.body);
        res.redirect('/homepage.html?cadastro=sucesso');
    } catch (err) {
        if (!(err instanceof ErroUsuario)) console.error('Erro ao cadastrar:', err.message);
        const codigo = err instanceof ErroUsuario ? err.codigo : 'ERRO_SERVIDOR';
        res.redirect('/homepage.html?erro_cadastro=' + encodeURIComponent(codigo));
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, senha } = req.body;
        const usuario = await autenticar(email, senha);
        if (!usuario) return res.redirect('/homepage.html?erro=1');
        await iniciarSessao(req, usuario.id);
        res.redirect('/index.html');
    } catch (err) {
        console.error('Erro no login:', err.message);
        res.redirect('/homepage.html?erro=servidor');
    }
});

// Login com Google no site: o botão do Google Identity Services entrega o "credential"
// (ID token) para a página, que manda para cá.
router.post('/auth/google', async (req, res) => {
    try {
        const perfil = await verificarTokenGoogle(req.body.credential);
        const usuario = await entrarComGoogle(perfil);
        await iniciarSessao(req, usuario.id);
        res.json({ ok: true, redirect: '/index.html' });
    } catch (err) {
        responderErroJson(res, err, '/auth/google');
    }
});

router.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.redirect('/homepage.html');
    });
});

// =========================================================
// API JSON (aplicativo mobile, login por token)
// =========================================================

// Configuração pública: os Client IDs do Google não são segredo (vão no HTML/no app).
router.get('/api/config', (req, res) => {
    const ids = clientIds();
    res.json({ ok: true, google: { webClientId: ids.web, androidClientId: ids.android, iosClientId: ids.ios } });
});

router.post('/api/cadastrar', async (req, res) => {
    try {
        const usuario = await cadastrar(req.body);
        const token = await criarToken(usuario.id);
        res.status(201).json({ ok: true, token, usuario });
    } catch (err) {
        responderErroJson(res, err, '/api/cadastrar');
    }
});

router.post('/api/login', async (req, res) => {
    try {
        const usuario = await autenticar(req.body.email, req.body.senha);
        if (!usuario) {
            return res.status(401).json({ ok: false, codigo: 'LOGIN_INVALIDO', erro: 'E-mail ou senha incorretos.' });
        }
        const token = await criarToken(usuario.id);
        res.json({ ok: true, token, usuario });
    } catch (err) {
        responderErroJson(res, err, '/api/login');
    }
});

router.post('/api/auth/google', async (req, res) => {
    try {
        const perfil = await verificarTokenGoogle(req.body.idToken);
        const usuario = await entrarComGoogle(perfil);
        const token = await criarToken(usuario.id);
        res.json({ ok: true, token, usuario });
    } catch (err) {
        responderErroJson(res, err, '/api/auth/google');
    }
});

router.get('/api/me', verificarAutenticacao, async (req, res) => {
    try {
        const usuario = await buscarUsuario(req.usuarioId);
        if (!usuario) return res.status(401).json({ ok: false, erro: 'Não autenticado' });
        res.json({ ok: true, usuario });
    } catch (err) {
        responderErroJson(res, err, '/api/me');
    }
});

router.post('/api/logout', verificarAutenticacao, async (req, res) => {
    try {
        if (req.tokenApi) await revogarToken(req.tokenApi);
        res.json({ ok: true });
    } catch (err) {
        responderErroJson(res, err, '/api/logout');
    }
});

module.exports = router;
