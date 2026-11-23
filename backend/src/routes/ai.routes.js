const express = require('express');
const pool = require('../config/db');
const verificarAutenticacao = require('../middlewares/auth');
const { perguntarSemContexto, perguntarComContexto, ErroDify } = require('../services/difyService');

const router = express.Router();

const MSG_ERRO_IA = "Não foi possível obter a resposta da IA agora. Tente novamente em instantes.";
const MAX_PERGUNTA = 1000;

function perguntaValida(pergunta) {
    return typeof pergunta === 'string' && pergunta.trim() && pergunta.length <= MAX_PERGUNTA;
}

// "conversa_id" (opcional): conversa do histórico que está sendo continuada.
// Devolve a conversa do usuário, null se não veio id, ou false se o id não é dele.
async function carregarConversa(conversaId, usuarioId) {
    if (conversaId === undefined || conversaId === null || conversaId === '') return null;
    const id = Number(conversaId);
    if (!Number.isInteger(id) || id <= 0) return false;
    const { rows } = await pool.query(
        'SELECT id, dify_conversation_id FROM conversas WHERE id = $1 AND usuario_id = $2',
        [id, usuarioId]
    );
    return rows[0] || false;
}

// Guarda o id da conversa do Dify na conversa do histórico (primeira resposta,
// ou quando o Dify teve de abrir uma conversa nova).
async function lembrarConversaDify(conversa, resposta) {
    const novoId = resposta && resposta.conversation_id;
    if (conversa && novoId && novoId !== conversa.dify_conversation_id) {
        await pool.query('UPDATE conversas SET dify_conversation_id = $1 WHERE id = $2', [novoId, conversa.id]);
    }
}

function responderErroIa(res, err, rota) {
    if (err instanceof ErroDify) {
        return res.status(err.http).json({ ok: false, codigo: err.codigo, erro: err.mensagemUsuario });
    }
    console.error(`ERRO DIFY (${rota}):`, err?.response?.data || err.message);
    res.status(502).json({ ok: false, erro: MSG_ERRO_IA });
}

// Exige login (cada pergunta consome o limite do Dify) e não devolve o erro bruto do Dify.
router.post('/pergunta', verificarAutenticacao, async (req, res) => {
    try {
        const { pergunta, conversa_id } = req.body;
        if (!perguntaValida(pergunta)) {
            return res.status(400).json({ ok: false, erro: `Informe uma pergunta de até ${MAX_PERGUNTA} caracteres.` });
        }
        const conversa = await carregarConversa(conversa_id, req.usuarioId);
        if (conversa === false) return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });

        const resposta = await perguntarSemContexto(pergunta, {
            usuarioId: req.usuarioId,
            conversationId: conversa && conversa.dify_conversation_id,
        });
        await lembrarConversaDify(conversa, resposta);
        res.json({ ok: true, resposta, texto: resposta?.answer || "", conversation_id: resposta?.conversation_id || null });
    } catch (err) {
        responderErroIa(res, err, '/pergunta');
    }
});

router.post('/chat-com-link', verificarAutenticacao, async (req, res) => {
    try {
        const { pergunta, link, conversa_id } = req.body;
        if (!link || typeof link !== 'string' || !perguntaValida(pergunta)) {
            return res.status(400).json({ ok: false, erro: "Informe o link do canal e uma pergunta de até " + MAX_PERGUNTA + " caracteres." });
        }
        const conversa = await carregarConversa(conversa_id, req.usuarioId);
        if (conversa === false) return res.status(404).json({ ok: false, erro: "Conversa não encontrada" });

        let contextoBanco = "Nenhum dado encontrado no banco.";
        const queryBanco = await pool.query(
            `SELECT c.titulo_canal, c.total_inscritos, c.total_visualizacoes as views_totais,
                    v.titulo_video, v.visualizacoes as views_video, v.duracao
             FROM canais_youtube c
             LEFT JOIN videos_youtube v ON c.id_canal = v.id_canal
             WHERE c.url_canal = $1
             LIMIT 15`,
            [link]
        );

        if (queryBanco.rows.length > 0) {
            contextoBanco = JSON.stringify(queryBanco.rows);
        }

        const resposta = await perguntarComContexto(pergunta, link, contextoBanco, {
            usuarioId: req.usuarioId,
            conversationId: conversa && conversa.dify_conversation_id,
        });
        await lembrarConversaDify(conversa, resposta);
        // "resposta" continua com o objeto completo do Dify; "texto" é só a resposta pronta para exibir.
        res.json({ ok: true, resposta, texto: resposta?.answer || "", conversation_id: resposta?.conversation_id || null });
    } catch (err) {
        responderErroIa(res, err, '/chat-com-link');
    }
});

module.exports = router;
