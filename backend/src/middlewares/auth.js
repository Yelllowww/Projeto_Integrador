const { usuarioDoToken } = require('../services/tokenService');

// Middleware que verifica se o usuário está logado.
// Aceita os dois jeitos de entrar:
//   - site: cookie de sessão (req.session.logado)
//   - app mobile: cabeçalho "Authorization: Bearer <token>"
// Em ambos os casos deixa o id em req.usuarioId, que é o que as rotas usam.
// Uso: router.get('/rota-protegida', verificarAutenticacao, (req, res) => {...})
async function verificarAutenticacao(req, res, next) {
    if (req.session && req.session.logado && req.session.usuario_id) {
        req.usuarioId = req.session.usuario_id;
        return next();
    }

    const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
    if (m) {
        const usuarioId = await usuarioDoToken(m[1]);
        if (usuarioId) {
            req.usuarioId = usuarioId;
            req.tokenApi = m[1];
            return next();
        }
    }

    return res.status(401).json({ ok: false, erro: "Não autenticado" });
}

module.exports = verificarAutenticacao;
