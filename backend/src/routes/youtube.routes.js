const express = require('express');
const pool = require('../config/db');
const verificarAutenticacao = require('../middlewares/auth');
const { rasparCanalYoutube, validarUrlCanal, ErroRaspagem } = require('../services/apifyService');

const router = express.Router();

// Salvamentos um de cada vez. Antes, duas análises do mesmo canal ao mesmo tempo
// (duplo clique, ou duas pessoas) faziam "procura o canal -> não achou -> insere" em paralelo:
// a segunda batia no UNIQUE de url_canal e o usuário via erro 500, e os vídeos das duas
// podiam se misturar. A raspagem (a parte demorada) continua em paralelo; só o banco espera.
let filaSalvamento = Promise.resolve();
function emFila(tarefa) {
    const p = filaSalvamento.then(tarefa);
    filaSalvamento = p.catch(() => {});
    return p;
}

async function salvarCanal(url, channelInfo, videoData) {
    // Upsert: cria o canal ou atualiza o existente num passo só
    const { rows } = await pool.query(
        `INSERT INTO canais_youtube
            (url_canal, titulo_canal, descricao_canal, foto_perfil, total_inscritos, total_visualizacoes, data_atualizacao)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT(url_canal) DO UPDATE SET
            titulo_canal = excluded.titulo_canal, descricao_canal = excluded.descricao_canal,
            foto_perfil = excluded.foto_perfil, total_inscritos = excluded.total_inscritos,
            total_visualizacoes = excluded.total_visualizacoes, data_atualizacao = excluded.data_atualizacao
         RETURNING id_canal`,
        [
            url,
            channelInfo.title,
            channelInfo.description,
            channelInfo.avatarUrl,
            channelInfo.subscribers,
            channelInfo.channelTotalViews,
        ]
    );
    const idCanal = rows[0].id_canal;

    await pool.query('DELETE FROM videos_youtube WHERE id_canal = $1', [idCanal]);
    for (const v of videoData) {
        await pool.query(
            `INSERT INTO videos_youtube (id_canal, titulo_video, visualizacoes, duracao, data_publicacao, data_criacao)
             VALUES ($1, $2, $3, $4, $5, NOW())`,
            [idCanal, v.title, v.viewCount, v.duration, v.date]
        );
    }
}

// Agora exige login (cada raspagem consome crédito do Apify), valida o link,
// e devolve mensagens amigáveis em vez do erro bruto do Apify.
router.post('/youtube', verificarAutenticacao, async (req, res) => {
    try {
        const url = validarUrlCanal(req.body.url);

        console.log("Iniciando raspagem no Apify para:", url);
        const { channelInfo, videoData } = await rasparCanalYoutube(url);

        await emFila(() => salvarCanal(url, channelInfo, videoData));

        // Site: lembra o canal na sessão para o painel voltar igual depois de um F5.
        // Canal novo = conversa nova (a próxima pergunta abre outra conversa no histórico).
        if (req.session && req.session.logado) {
            req.session.ultimoCanal = url;
            req.session.conversaAtual = null;
        }

        console.log(`Raspagem concluída e banco atualizado para: ${channelInfo.title}`);
        // "url" volta padronizada: o frontend usa esse mesmo valor no chat, para casar com o banco
        res.json({ ok: true, url, channel: channelInfo, videos: videoData });
    } catch (err) {
        if (err instanceof ErroRaspagem) {
            console.error(`ERRO NA RASPAGEM [${err.codigo}]:`, err.message);
            return res.status(err.http).json({ ok: false, codigo: err.codigo, erro: err.mensagemUsuario });
        }
        console.error("ERRO AO SALVAR NO BANCO:", err.message);
        res.status(500).json({ ok: false, erro: "A análise terminou, mas não foi possível salvar os dados. Tente novamente." });
    }
});

// GET /painel/estado - o que o painel do site estava mostrando antes do F5:
// último canal analisado (lido do banco, SEM chamar o Apify de novo) e a conversa em andamento.
router.get('/painel/estado', verificarAutenticacao, async (req, res) => {
    try {
        const estado = { ok: true, url: null, channel: null, videos: [], conversa: null };
        const sessao = req.session || {};

        if (sessao.ultimoCanal) {
            const { rows } = await pool.query(
                `SELECT id_canal, url_canal, titulo_canal, descricao_canal, foto_perfil, total_inscritos, total_visualizacoes
                 FROM canais_youtube WHERE url_canal = $1`,
                [sessao.ultimoCanal]
            );
            if (rows.length) {
                const c = rows[0];
                const videos = await pool.query(
                    'SELECT titulo_video, visualizacoes, duracao, data_publicacao FROM videos_youtube WHERE id_canal = $1 ORDER BY id ASC',
                    [c.id_canal]
                );
                estado.url = c.url_canal;
                estado.channel = {
                    title: c.titulo_canal,
                    description: c.descricao_canal || '',
                    avatarUrl: c.foto_perfil || '',
                    subscribers: c.total_inscritos || 0,
                    channelTotalViews: c.total_visualizacoes || 0,
                };
                estado.videos = videos.rows.map((v) => ({
                    title: v.titulo_video,
                    viewCount: v.visualizacoes || 0,
                    duration: v.duracao,
                    date: v.data_publicacao,
                }));
            }
        }

        if (sessao.conversaAtual) {
            const dona = await pool.query('SELECT id FROM conversas WHERE id = $1 AND usuario_id = $2', [sessao.conversaAtual, req.usuarioId]);
            if (dona.rows.length) {
                const msgs = await pool.query(
                    'SELECT dados_conversa FROM mensagens WHERE conversa_id = $1 ORDER BY criacao ASC, id ASC',
                    [sessao.conversaAtual]
                );
                estado.conversa = {
                    id: sessao.conversaAtual,
                    mensagens: msgs.rows.map((m) => {
                        try {
                            const d = JSON.parse(m.dados_conversa);
                            return { pergunta: String(d.pergunta || ''), resposta: String(d.resposta || '') };
                        } catch (e) {
                            return { pergunta: '', resposta: String(m.dados_conversa || '') };
                        }
                    }),
                };
            }
        }

        res.json(estado);
    } catch (err) {
        console.error('Erro ao carregar o estado do painel:', err.message);
        res.status(500).json({ ok: false, erro: 'Erro no servidor. Tente novamente em instantes.' });
    }
});

module.exports = router;