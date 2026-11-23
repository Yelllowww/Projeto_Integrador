const crypto = require('crypto');
const pool = require('../config/db');

// Tokens de acesso do aplicativo mobile (o app não usa cookie de sessão).
// O token vai para o celular uma única vez; no banco fica só o hash SHA-256,
// então um vazamento do vidwise.db não entrega tokens válidos.
const VALIDADE_DIAS = 30;

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function criarToken(usuarioId) {
    const token = crypto.randomBytes(32).toString('base64url');
    const expira = Date.now() + VALIDADE_DIAS * 24 * 60 * 60 * 1000;
    await pool.query(
        'INSERT INTO tokens_api (token_hash, usuario_id, expira) VALUES ($1, $2, $3)',
        [hashToken(token), usuarioId, expira]
    );
    return token;
}

// Devolve o id do usuário dono do token, ou null se o token não existe ou venceu.
async function usuarioDoToken(token) {
    if (!token) return null;
    const { rows } = await pool.query(
        'SELECT usuario_id FROM tokens_api WHERE token_hash = $1 AND expira > $2',
        [hashToken(token), Date.now()]
    );
    return rows.length ? rows[0].usuario_id : null;
}

async function revogarToken(token) {
    await pool.query('DELETE FROM tokens_api WHERE token_hash = $1', [hashToken(token)]);
}

module.exports = { criarToken, usuarioDoToken, revogarToken };
