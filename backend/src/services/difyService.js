const axios = require('axios');

const DIFY_URL = "https://api.dify.ai/v1/chat-messages";

// Antes não havia limite: se o Dify demorasse, o chat ficava em "Pensando..." para sempre.
const TIMEOUT_MS = Number(process.env.DIFY_TIMEOUT_MS) || 90000;

class ErroDify extends Error {
    constructor(codigo, mensagemUsuario, http) {
        super(mensagemUsuario);
        this.name = 'ErroDify';
        this.codigo = codigo;
        this.mensagemUsuario = mensagemUsuario;
        this.http = http;
    }
}

async function postarNoDify(payload) {
    const resp = await axios.post(DIFY_URL, payload, {
        timeout: TIMEOUT_MS,
        headers: {
            Authorization: `Bearer ${process.env.DIFY_API_KEY}`,
            "Content-Type": "application/json",
        },
    });
    return resp.data;
}

// Uma única função para as duas chamadas (com e sem dados do canal).
// - user: cada usuário do VidWise vira um usuário separado no Dify
//   (antes todos eram "usuario-vidwise").
// - conversationId: continua uma conversa do Dify, para a IA lembrar das perguntas
//   anteriores (antes cada pergunta chegava como se fosse a primeira).
async function chamarDify({ pergunta, inputs = {}, usuarioId, conversationId }) {
    const payload = {
        inputs,
        query: pergunta,
        response_mode: "blocking",
        user: `vidwise-${usuarioId}`,
    };
    if (conversationId) payload.conversation_id = conversationId;

    try {
        return await postarNoDify(payload);
    } catch (err) {
        // Conversa apagada/expirada no Dify: começa uma nova em vez de falhar
        if (conversationId && err?.response?.status === 404) {
            delete payload.conversation_id;
            try {
                return await postarNoDify(payload);
            } catch (err2) {
                err = err2;
            }
        }
        if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
            throw new ErroDify('DIFY_DEMOROU', 'A IA demorou demais para responder. Tente novamente.', 504);
        }
        throw err;
    }
}

function perguntarSemContexto(pergunta, opcoes = {}) {
    return chamarDify({ pergunta, ...opcoes });
}

// O app do Dify aceita no máximo 60 caracteres na variável "link" (configurado lá no Dify).
// Links maiores (ex.: /c/NomeComprido, ou @ com acento, que vira %C3%A3) faziam o Dify
// recusar a pergunta. O link serve só de referência: os dados reais vão em "dados_canal".
const LINK_MAX_DIFY = 60;
function linkParaDify(link) {
    let texto = String(link || '');
    try {
        texto = decodeURIComponent(texto);
    } catch (e) {
        /* link com % solto: usa como veio */
    }
    return texto.slice(0, LINK_MAX_DIFY);
}

function perguntarComContexto(pergunta, link, dadosCanal, opcoes = {}) {
    return chamarDify({ pergunta, inputs: { link: linkParaDify(link), dados_canal: dadosCanal }, ...opcoes });
}

module.exports = { perguntarSemContexto, perguntarComContexto, ErroDify };
