const { ApifyClient } = require('apify');

// Erro "esperado" da raspagem: carrega uma mensagem amigável para o usuário
// e o status HTTP a devolver. O detalhe técnico fica só no log do servidor.
class ErroRaspagem extends Error {
    constructor(codigo, mensagemUsuario, http = 502, detalhe = '') {
        super(detalhe || mensagemUsuario);
        this.name = 'ErroRaspagem';
        this.codigo = codigo;
        this.mensagemUsuario = mensagemUsuario;
        this.http = http;
    }
}

// Aceita só links de canal do YouTube e devolve o link padronizado
// (sem parâmetros, sem barra no fim), que é a chave usada no banco.
function validarUrlCanal(entrada) {
    let u;
    try {
        // typeof: antes uma lista ["https://..."] virava texto pelo String() e passava
        if (typeof entrada !== 'string') throw new Error('não é texto');
        u = new URL(entrada.trim());
    } catch (e) {
        throw new ErroRaspagem('URL_INVALIDA', 'Cole o link completo do canal, por exemplo https://www.youtube.com/@nomedocanal', 400);
    }
    const hostsOk = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
    const base = u.pathname.match(/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/);
    if (!['http:', 'https:'].includes(u.protocol) || !hostsOk.includes(u.hostname) || !base) {
        throw new ErroRaspagem('URL_INVALIDA', 'O link precisa ser de um canal do YouTube (ex.: https://www.youtube.com/@nomedocanal). Links de vídeo não funcionam.', 400);
    }
    return 'https://www.youtube.com/' + base[1];
}

// Converte os erros do Apify em mensagens que o usuário entende.
function traduzirErroApify(err) {
    const status = err?.statusCode || err?.response?.status;
    const texto = String(err?.message || '');
    if (status === 401 || /not authenticated|invalid token/i.test(texto)) {
        return new ErroRaspagem('APIFY_TOKEN_INVALIDO', 'O serviço de análise está mal configurado (token do Apify inválido). Avise o administrador.', 502, texto);
    }
    if (status === 402 || /usage limit|not enough|insufficient|credit|payment/i.test(texto)) {
        return new ErroRaspagem('APIFY_SEM_CREDITO', 'O limite de uso do serviço de análise acabou. Tente novamente mais tarde.', 503, texto);
    }
    if (status === 403) {
        return new ErroRaspagem('APIFY_SEM_PERMISSAO', 'O serviço de análise recusou o acesso. Avise o administrador.', 502, texto);
    }
    if (status === 404) {
        return new ErroRaspagem('APIFY_ATOR_NAO_ENCONTRADO', 'O robô de raspagem não foi encontrado no Apify. Avise o administrador.', 502, texto);
    }
    if (status === 429) {
        return new ErroRaspagem('APIFY_LIMITE_REQUISICOES', 'Muitas análises ao mesmo tempo. Aguarde um instante e tente de novo.', 429, texto);
    }
    return new ErroRaspagem('APIFY_FALHA', 'Não foi possível analisar o canal agora. Tente novamente em instantes.', 502, texto);
}

async function rasparCanalYoutube(url) {
    if (!process.env.APIFY_TOKEN || !process.env.APIFY_TOKEN.trim()) {
        throw new ErroRaspagem('SEM_TOKEN', 'O serviço de análise não está configurado (falta APIFY_TOKEN no .env). Avise o administrador.', 500);
    }

    let run, items;
    try {
        const apifyClient = new ApifyClient({ token: process.env.APIFY_TOKEN.trim() });

        // waitSecs: se a raspagem passar disso, devolvemos erro em vez de deixar o usuário esperando para sempre
        run = await apifyClient
            .actor("streamers/youtube-channel-scraper")
            .call({ startUrls: [{ url }], maxResults: 50 }, { waitSecs: 180 });

        if (run.status !== 'SUCCEEDED') {
            const timeout = run.status === 'RUNNING' || run.status === 'READY' || run.status === 'TIMED-OUT';
            throw new ErroRaspagem(
                timeout ? 'APIFY_DEMOROU' : 'APIFY_EXECUCAO_FALHOU',
                timeout
                    ? 'A análise demorou mais que o esperado. Tente novamente em alguns minutos.'
                    : 'A raspagem do canal falhou. Confira se o link está correto e se o canal é público.',
                504,
                'Run terminou com status ' + run.status
            );
        }

        ({ items = [] } = await apifyClient.dataset(run.defaultDatasetId).listItems());
    } catch (err) {
        if (err instanceof ErroRaspagem) throw err;
        throw traduzirErroApify(err);
    }

    if (!items.length) {
        throw new ErroRaspagem('CANAL_SEM_DADOS', 'Não encontramos dados para esse canal. Confira o link e se o canal é público.', 404);
    }

    const videoItems = items.filter(
        (i) => i.type === "video" || i.itemType === "video" || (i.title && i.type !== "channel")
    );
    const about = items.find((i) => i.type === "channel") || videoItems[0]?.aboutChannelInfo || {};

    const channelInfo = {
        title: about.channelName || about.title || "Canal",
        description: about.channelDescription || about.description || "",
        avatarUrl: about.channelAvatarUrl || about.avatar || "",
        subscribers: about.numberOfSubscribers ?? about.subscribers ?? 0,
        channelTotalViews: about.channelTotalViews ?? about.totalViews ?? 0,
    };

    const videoData = videoItems.map((v) => ({
        title: v.title || v.videoTitle || "Sem título",
        viewCount: v.viewCount ?? v.views ?? 0,
        duration: v.duration || v.videoDuration || "-",
        date: v.date || v.uploadDate || v.publishedAt || "-",
    }));

    return { channelInfo, videoData };
}

module.exports = { rasparCanalYoutube, validarUrlCanal, ErroRaspagem };