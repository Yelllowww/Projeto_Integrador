const express = require('express');
const pool = require('../config/db');
const verificarAutenticacao = require('../middlewares/auth');
const { rasparCanalYoutube, validarUrlCanal, ErroRaspagem } = require('../services/apifyService');

const router = express.Router();

// Agora exige login (cada raspagem consome crédito do Apify), valida o link,
// e devolve mensagens amigáveis em vez do erro bruto do Apify.
router.post('/youtube', verificarAutenticacao, async (req, res) => {
    try {
        const url = validarUrlCanal(req.body.url);

        console.log("Iniciando raspagem no Apify para:", url);
        const { channelInfo, videoData } = await rasparCanalYoutube(url);

        // Verifica se o canal já existe no banco (lógica upsert)
        const verificaCanal = await pool.query(
            'SELECT id_canal FROM canais_youtube WHERE url_canal = $1',
            [url]
        );
        let idCanal;

        if (verificaCanal.rows.length > 0) {
            idCanal = verificaCanal.rows[0].id_canal;
            await pool.query(
                `UPDATE canais_youtube
                 SET titulo_canal = $1, descricao_canal = $2, foto_perfil = $3,
                     total_inscritos = $4, total_visualizacoes = $5, data_atualizacao = NOW()
                 WHERE id_canal = $6`,
                [
                    channelInfo.title,
                    channelInfo.description,
                    channelInfo.avatarUrl,
                    channelInfo.subscribers,
                    channelInfo.channelTotalViews,
                    idCanal,
                ]
            );
            await pool.query('DELETE FROM videos_youtube WHERE id_canal = $1', [idCanal]);
        } else {
            const insertCanal = await pool.query(
                `INSERT INTO canais_youtube
                    (url_canal, titulo_canal, descricao_canal, foto_perfil, total_inscritos, total_visualizacoes, data_atualizacao)
                 VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING id_canal`,
                [
                    url,
                    channelInfo.title,
                    channelInfo.description,
                    channelInfo.avatarUrl,
                    channelInfo.subscribers,
                    channelInfo.channelTotalViews,
                ]
            );
            idCanal = insertCanal.rows[0].id_canal;
        }

        for (const v of videoData) {
            await pool.query(
                `INSERT INTO videos_youtube (id_canal, titulo_video, visualizacoes, duracao, data_publicacao, data_criacao)
                 VALUES ($1, $2, $3, $4, $5, NOW())`,
                [idCanal, v.title, v.viewCount, v.duration, v.date]
            );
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

module.exports = router;