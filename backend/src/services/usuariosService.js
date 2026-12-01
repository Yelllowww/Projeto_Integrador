const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('../config/db');

// Erro "esperado" de cadastro/login: código estável (o site usa na URL, o app no JSON),
// mensagem pronta para o usuário e status HTTP. Nunca carrega detalhe do banco.
class ErroUsuario extends Error {
    constructor(codigo, mensagem, http = 400) {
        super(mensagem);
        this.name = 'ErroUsuario';
        this.codigo = codigo;
        this.http = http;
    }
}

const SENHA_MIN = 6;
const SENHA_MAX = 72; // o bcrypt ignora o que passa de 72 bytes
const NOME_MAX = 100;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizarEmail(email) {
    return String(email || '').trim().toLowerCase();
}

function publico(usuario) {
    return { id: usuario.id, nome: usuario.nome, email: usuario.email };
}

// Antes o /cadastrar aceitava e-mail vazio, sem senha (quebrava no bcrypt) etc.,
// porque só o HTML conferia os campos.
function validarCadastro({ nome, email, senha } = {}) {
    // Só aceita texto: antes um objeto virava o nome "[object Object]" pelo String()
    const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';
    const emailLimpo = typeof email === 'string' ? normalizarEmail(email) : '';

    if (!nomeLimpo || nomeLimpo.length > NOME_MAX) {
        throw new ErroUsuario('NOME_INVALIDO', `Informe seu nome (até ${NOME_MAX} caracteres).`);
    }
    if (!EMAIL_REGEX.test(emailLimpo) || emailLimpo.length > 254) {
        throw new ErroUsuario('EMAIL_INVALIDO', 'Informe um e-mail válido.');
    }
    if (typeof senha !== 'string' || senha.length < SENHA_MIN || Buffer.byteLength(senha) > SENHA_MAX) {
        throw new ErroUsuario('SENHA_INVALIDA', `A senha precisa ter entre ${SENHA_MIN} e ${SENHA_MAX} caracteres.`);
    }
    return { nome: nomeLimpo, email: emailLimpo, senha };
}

async function buscarPorEmail(email) {
    // LOWER(): contas antigas podem ter sido criadas com letras maiúsculas no e-mail
    const { rows } = await pool.query('SELECT * FROM usuarios WHERE LOWER(email) = $1', [normalizarEmail(email)]);
    return rows[0] || null;
}

async function buscarUsuario(id) {
    const { rows } = await pool.query('SELECT id, nome, email FROM usuarios WHERE id = $1', [id]);
    return rows[0] ? publico(rows[0]) : null;
}

async function cadastrar(dados) {
    const { nome, email, senha } = validarCadastro(dados);
    if (await buscarPorEmail(email)) {
        throw new ErroUsuario('EMAIL_EM_USO', 'Este e-mail já está cadastrado. Faça login.', 409);
    }
    const senhaHash = await bcrypt.hash(senha, 10);
    try {
        const { rows } = await pool.query(
            'INSERT INTO usuarios (nome, email, senha) VALUES ($1, $2, $3) RETURNING id, nome, email',
            [nome, email, senhaHash]
        );
        return publico(rows[0]);
    } catch (err) {
        // Dois cadastros iguais ao mesmo tempo: o segundo cai aqui
        if (/UNIQUE/i.test(err.message)) {
            throw new ErroUsuario('EMAIL_EM_USO', 'Este e-mail já está cadastrado. Faça login.', 409);
        }
        throw err;
    }
}

// Devolve o usuário se e-mail e senha conferem; null caso contrário.
async function autenticar(email, senha) {
    if (!email || typeof senha !== 'string' || !senha) return null;
    const usuario = await buscarPorEmail(email);
    if (!usuario) return null;
    const ok = await bcrypt.compare(senha, usuario.senha).catch(() => false);
    return ok ? publico(usuario) : null;
}

// Recebe o conteúdo já verificado do ID token do Google e devolve o usuário do VidWise:
// 1) conta já ligada a esse Google; 2) conta com o mesmo e-mail (liga ao Google);
// 3) conta nova.
async function entrarComGoogle(perfil) {
    const googleId = String(perfil.sub || '');
    const email = normalizarEmail(perfil.email);
    if (!googleId || !email) {
        throw new ErroUsuario('GOOGLE_SEM_EMAIL', 'Sua conta Google não informou um e-mail.', 400);
    }

    const ligado = await pool.query('SELECT * FROM usuarios WHERE google_id = $1', [googleId]);
    if (ligado.rows.length) return publico(ligado.rows[0]);

    // Só liga a uma conta existente se o Google garantir que o e-mail é dessa pessoa
    if (!perfil.email_verified) {
        throw new ErroUsuario('GOOGLE_EMAIL_NAO_VERIFICADO', 'O e-mail da sua conta Google não está verificado.', 403);
    }

    const existente = await buscarPorEmail(email);
    if (existente) {
        await pool.query('UPDATE usuarios SET google_id = $1 WHERE id = $2', [googleId, existente.id]);
        return publico(existente);
    }

    // Conta criada pelo Google não tem senha própria: guarda o hash de um valor aleatório,
    // que ninguém conhece. A coluna "senha" continua NOT NULL, como no esquema original.
    const senhaInutilizavel = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
    const nome = String(perfil.name || '').trim().slice(0, NOME_MAX) || email.split('@')[0];
    const { rows } = await pool.query(
        'INSERT INTO usuarios (nome, email, senha, google_id) VALUES ($1, $2, $3, $4) RETURNING id, nome, email',
        [nome, email, senhaInutilizavel, googleId]
    );
    return publico(rows[0]);
}

module.exports = { ErroUsuario, validarCadastro, cadastrar, autenticar, entrarComGoogle, buscarUsuario };
