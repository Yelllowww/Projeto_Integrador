// Exporta os dados do VidWise para CSV, prontos para o Google Data Studio (Looker Studio).
// Uso (dentro da pasta backend):  node exportar-csv.js
// Gera a pasta backend/exportacao/ com:
//   - canais.csv  (uma linha por canal analisado)
//   - videos.csv  (uma linha por vídeo, já com os dados do canal junto)
// A tabela de usuários NÃO é exportada de propósito (e-mails e senhas).

const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

const ARQUIVO_BANCO = process.env.DB_FILE || path.resolve(__dirname, 'vidwise.db');
const PASTA_SAIDA = path.resolve(__dirname, 'exportacao');

// "1:05:30" -> 3930, "15:32" -> 932, "-" ou inválido -> ''
function duracaoEmSegundos(texto) {
    if (!texto || !/^\d+(:\d{1,2}){1,2}$/.test(String(texto).trim())) return '';
    const partes = String(texto).trim().split(':').map(Number);
    return partes.reduce((total, p) => total * 60 + p, 0);
}

// Devolve AAAA-MM-DD (formato que o Data Studio reconhece como data) ou ''
function dataIso(valor) {
    if (!valor || valor === '-') return '';
    const d = new Date(valor);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function celula(v) {
    if (v === null || v === undefined) return '';
    const s = String(v).replace(/\r?\n/g, ' ');
    return /[",;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function gravarCsv(nomeArquivo, colunas, linhas) {
    const conteudo = [colunas.join(',')]
        .concat(linhas.map((l) => colunas.map((c) => celula(l[c])).join(',')))
        .join('\r\n');
    // BOM no início para os acentos aparecerem certo no Excel e no Data Studio
    fs.writeFileSync(path.join(PASTA_SAIDA, nomeArquivo), '﻿' + conteudo, 'utf8');
}

(async () => {
    if (!fs.existsSync(ARQUIVO_BANCO)) {
        console.error('Banco não encontrado em ' + ARQUIVO_BANCO + '. Rode o servidor e analise algum canal antes.');
        process.exit(1);
    }

    const db = await open({ filename: ARQUIVO_BANCO, driver: sqlite3.Database });

    const canais = await db.all(`
        SELECT c.id_canal, c.titulo_canal, c.url_canal, c.total_inscritos, c.total_visualizacoes,
               COUNT(v.id) AS videos_analisados,
               COALESCE(ROUND(AVG(v.visualizacoes)), 0) AS media_views_por_video
        FROM canais_youtube c
        LEFT JOIN videos_youtube v ON v.id_canal = c.id_canal
        GROUP BY c.id_canal
        ORDER BY c.titulo_canal`);

    const videosBrutos = await db.all(`
        SELECT v.id AS id_video, c.titulo_canal, c.url_canal, v.titulo_video,
               v.visualizacoes, v.duracao, v.data_publicacao
        FROM videos_youtube v
        JOIN canais_youtube c ON c.id_canal = v.id_canal
        ORDER BY c.titulo_canal, v.visualizacoes DESC`);

    const videos = videosBrutos.map((v) => {
        const iso = dataIso(v.data_publicacao);
        return {
            ...v,
            duracao_segundos: duracaoEmSegundos(v.duracao),
            data_publicacao_iso: iso,
            ano_mes: iso ? iso.slice(0, 7) : '',
        };
    });

    fs.mkdirSync(PASTA_SAIDA, { recursive: true });
    gravarCsv('canais.csv',
        ['id_canal', 'titulo_canal', 'url_canal', 'total_inscritos', 'total_visualizacoes', 'videos_analisados', 'media_views_por_video'],
        canais);
    gravarCsv('videos.csv',
        ['id_video', 'titulo_canal', 'url_canal', 'titulo_video', 'visualizacoes', 'duracao', 'duracao_segundos', 'data_publicacao', 'data_publicacao_iso', 'ano_mes'],
        videos);

    console.log(`Pronto! ${canais.length} canal(is) e ${videos.length} vídeo(s) exportados para:`);
    console.log('  ' + path.join(PASTA_SAIDA, 'canais.csv'));
    console.log('  ' + path.join(PASTA_SAIDA, 'videos.csv'));
    if (!canais.length) console.log('Aviso: nenhum canal no banco ainda. Analise canais no VidWise e rode de novo.');
    await db.close();
})().catch((err) => {
    console.error('Erro ao exportar:', err.message);
    process.exit(1);
});