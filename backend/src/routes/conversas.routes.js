const express = require('express');
const pool = require('../config/db');
const verificarAutenticacao = require('../middlewares/auth');

const router = express.Router();

const TITULO_MAX = 100;
const TEXTO_MAX = 20000;
const MSG_ERRO = "Erro no servidor. Tente novamente em instantes.";

// Antes os erros 500 devolviam a mensagem bruta do SQLite (ex.: "SQLITE_CONSTRAINT...").
// Agora o detalhe fica só no log do servidor.
function erroServidor(res, contexto, err) {
    console.error(`Erro ao ${contexto}:`, err.message);
    res.status(500).json({ ok: false, erro: MSG_ERRO });
}

function idValido(valor) {
    const id = Number(valor);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function tituloValido(titulo) {
    return typeof titulo === 'string' && titulo.trim() && titulo.trim().length <= TITULO_MAX;
}

async function conversaDoUsuario(id, usuarioId) {
    const { rows } = await pool.query('SELECT id FROM conversas WHERE id = $1 AND usuario_id = $2', [id, usuarioId]);
    return rows.length > 0;
}

function lerDadosConversa(valor) {
    if (typeof valor !== 'string') return valor;
    try {
        return JSON.parse(valor);
    } catch (e) {
        return { pergunta: '', resposta: valor };
    }
}

// GET /conversas - Listar todas as conversas do usuário
router.get('/conversas', verificarAutenticacao, async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT c.id, c.titulo, c.criacao, c.link_canal,
                    (SELECT COUNT(*) FROM mensagens m WHERE m.conversa_id = c.id) AS total_mensagens
             FROM conversas c
             WHERE c.usuario_id = $1
             ORDER BY c.criacao DESC, c.id DESC`,
            [req.usuarioId]
        );
        res.json({ ok: true, conversas: resultado.rows });
    } catch (err) {
        erroServidor(res, 'listar conversas', err);
    }
});

// POST /conversas/nova - Criar nova conversa
// Campos opcionais novos: link (canal usado) e dify_conversation_id (memória da IA).
router.post('/conversas/nova', verificarAutenticacao, async (req, res) => {
    try {
        const { titulo, link, dify_conversation_id } = req.body;
        const novoTitulo = tituloValido(titulo)
            ? titulo.trim()
            : `Conversa ${new Date().toLocaleDateString('pt-BR')}`;
        const linkCanal = typeof link === 'string' && link.length <= 300 ? link : null;
        const difyId = typeof dify_conversation_id === 'string' && dify_conversation_id.length <= 100 ? dify_conversation_id : null;

        const resultado = await pool.query(
            `INSERT INTO conversas (usuario_id, titulo, link_canal, dify_conversation_id)
             VALUES ($1, $2, $3, $4) RETURNING id, titulo, criacao, link_canal`,
            [req.usuarioId, novoTitulo, linkCanal, difyId]
        );

        // Site: lembra a conversa em andamento para o chat voltar depois de um F5
        if (req.session && req.session.logado) req.session.conversaAtual = resultado.rows[0].id;

        res.json({ ok: true, conversa: resultado.rows[0] });
    } catch (err) {
        erroServidor(res, 'criar conversa', err);
    }
});

// GET /conversa/:id - Obter conversa com todas as mensagens
router.get('/conversa/:id', verificarAutenticacao, async (req, res) => {
    try {
        const id = idValido(req.params.id);
        if (!id) return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });

        const conversa = await pool.query(
            'SELECT id, usuario_id, titulo, criacao, link_canal FROM conversas WHERE id = $1 AND usuario_id = $2',
            [id, req.usuarioId]
        );

        if (conversa.rows.length === 0) {
            return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });
        }

        // id como desempate: mensagens salvas no mesmo segundo ficavam fora de ordem
        const mensagens = await pool.query(
            'SELECT id, dados_conversa, tokens, criacao FROM mensagens WHERE conversa_id = $1 ORDER BY criacao ASC, id ASC',
            [id]
        );

        res.json({
            ok: true,
            conversa: conversa.rows[0],
            mensagens: mensagens.rows.map((m) => ({ ...m, dados_conversa: lerDadosConversa(m.dados_conversa) })),
        });
    } catch (err) {
        erroServidor(res, 'obter conversa', err);
    }
});

// POST /conversa/:id/mensagem - Salvar nova mensagem
router.post('/conversa/:id/mensagem', verificarAutenticacao, async (req, res) => {
    try {
        const id = idValido(req.params.id);
        const { pergunta, resposta, tokens } = req.body;

        if (!id || !(await conversaDoUsuario(id, req.usuarioId))) {
            return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });
        }
        if (typeof pergunta !== 'string' || typeof resposta !== 'string' || !pergunta.trim() || !resposta.trim()
            || pergunta.length > TEXTO_MAX || resposta.length > TEXTO_MAX) {
            return res.status(400).json({ ok: false, erro: "Informe a pergunta e a resposta." });
        }

        const dadosConversa = {
            pergunta,
            resposta,
            timestamp: new Date().toISOString(),
        };

        const resultado = await pool.query(
            'INSERT INTO mensagens (conversa_id, dados_conversa, tokens, criacao) VALUES ($1, $2, $3, NOW()) RETURNING id, dados_conversa, tokens, criacao',
            [id, JSON.stringify(dadosConversa), Number(tokens) || 0]
        );

        res.json({ ok: true, mensagem: resultado.rows[0] });
    } catch (err) {
        erroServidor(res, 'salvar mensagem', err);
    }
});

// PUT /conversa/:id/titulo - Atualizar título da conversa
router.put('/conversa/:id/titulo', verificarAutenticacao, async (req, res) => {
    try {
        const id = idValido(req.params.id);
        const { titulo } = req.body;

        if (!id || !(await conversaDoUsuario(id, req.usuarioId))) {
            return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });
        }
        // Antes um título vazio chegava ao banco e voltava "NOT NULL constraint failed"
        if (!tituloValido(titulo)) {
            return res.status(400).json({ ok: false, erro: `O título precisa ter entre 1 e ${TITULO_MAX} caracteres.` });
        }

        const resultado = await pool.query(
            'UPDATE conversas SET titulo = $1 WHERE id = $2 RETURNING id, titulo, criacao, link_canal',
            [titulo.trim(), id]
        );

        res.json({ ok: true, conversa: resultado.rows[0] });
    } catch (err) {
        erroServidor(res, 'atualizar conversa', err);
    }
});

// DELETE /conversa/:id - Deletar conversa
router.delete('/conversa/:id', verificarAutenticacao, async (req, res) => {
    try {
        const id = idValido(req.params.id);

        if (!id || !(await conversaDoUsuario(id, req.usuarioId))) {
            return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });
        }

        await pool.query('DELETE FROM conversas WHERE id = $1', [id]);
        if (req.session && req.session.conversaAtual === id) req.session.conversaAtual = null;

        res.json({ ok: true, mensagem: "Conversa deletada com sucesso" });
    } catch (err) {
        erroServidor(res, 'deletar conversa', err);
    }
});

module.exports = router;
