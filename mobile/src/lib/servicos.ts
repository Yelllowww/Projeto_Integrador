import { ErroApi, http } from './api';
import type { CanalInfo, Video } from './tipos';

// Chamadas diretas ao Apify (análise do canal) e ao Dify (assistente de IA).
// Mesma lógica de backend/src/services/apifyService.js e difyService.js.
//
// As chaves vêm do arquivo mobile/.env (EXPO_PUBLIC_...) e ficam DENTRO do app:
// quem tiver o APK consegue extraí-las. Use só com pessoas de confiança.

const APIFY_TOKEN = (process.env.EXPO_PUBLIC_APIFY_TOKEN || '').trim();
const DIFY_API_KEY = (process.env.EXPO_PUBLIC_DIFY_API_KEY || '').trim();

const APIFY_ATOR = 'streamers~youtube-channel-scraper';
const DIFY_URL = 'https://api.dify.ai/v1/chat-messages';
export const MAX_PERGUNTA = 1000;

// ---------------------------------------------------------------------
// YouTube (Apify)
// ---------------------------------------------------------------------

// Aceita só links de canal e devolve o link padronizado (chave do banco local)
// (Sem a classe URL: a do React Native não implementa hostname/pathname.)
export function validarUrlCanal(entrada: string): string {
  const texto = String(entrada || '').trim();
  const partes = /^https?:\/\/([^/?#:]+)(?::\d+)?(\/[^?#]*)?/i.exec(texto);
  if (!partes) {
    throw new ErroApi('Cole o link completo do canal, por exemplo https://www.youtube.com/@nomedocanal', 400, 'URL_INVALIDA');
  }
  const host = partes[1].toLowerCase();
  const caminho = partes[2] || '/';
  const hostsOk = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
  const base = caminho.match(/^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/);
  if (!hostsOk.includes(host) || !base) {
    throw new ErroApi(
      'O link precisa ser de um canal do YouTube (ex.: https://www.youtube.com/@nomedocanal). Links de vídeo não funcionam.',
      400,
      'URL_INVALIDA'
    );
  }
  return 'https://www.youtube.com/' + base[1];
}

function erroApify(status: number, texto: string): ErroApi {
  if (status === 401 || /not authenticated|invalid token/i.test(texto)) {
    return new ErroApi('O serviço de análise está mal configurado (token do Apify inválido).', 502, 'APIFY_TOKEN_INVALIDO');
  }
  if (status === 402 || /usage limit|not enough|insufficient|credit|payment/i.test(texto)) {
    return new ErroApi('O limite de uso do serviço de análise acabou. Tente novamente mais tarde.', 503, 'APIFY_SEM_CREDITO');
  }
  if (status === 404) return new ErroApi('O robô de raspagem não foi encontrado no Apify.', 502, 'APIFY_ATOR_NAO_ENCONTRADO');
  if (status === 408) return new ErroApi('A análise demorou mais que o esperado. Tente novamente em alguns minutos.', 504, 'APIFY_DEMOROU');
  if (status === 429) return new ErroApi('Muitas análises ao mesmo tempo. Aguarde um instante e tente de novo.', 429, 'APIFY_LIMITE');
  return new ErroApi('Não foi possível analisar o canal agora. Tente novamente em instantes.', 502, 'APIFY_FALHA');
}

export async function analisarCanal(entrada: string): Promise<{ url: string; channel: CanalInfo; videos: Video[] }> {
  const url = validarUrlCanal(entrada);
  if (!APIFY_TOKEN) {
    throw new ErroApi('O app foi gerado sem a chave do Apify (EXPO_PUBLIC_APIFY_TOKEN no mobile/.env).', 500, 'SEM_TOKEN');
  }

  // run-sync-get-dataset-items: roda o robô e já devolve os itens (espera até 180 s)
  const r = await http('POST', `https://api.apify.com/v2/acts/${APIFY_ATOR}/run-sync-get-dataset-items?timeout=180&format=json`, {
    headers: { Authorization: `Bearer ${APIFY_TOKEN}` },
    body: { startUrls: [{ url }], maxResults: 50 },
    timeoutMs: 200000,
  });
  if (r.status < 200 || r.status >= 300) throw erroApify(r.status, r.texto);

  const items: any[] = Array.isArray(r.json) ? r.json : [];
  if (!items.length) {
    throw new ErroApi('Não encontramos dados para esse canal. Confira o link e se o canal é público.', 404, 'CANAL_SEM_DADOS');
  }

  const videoItems = items.filter((i) => i.type === 'video' || i.itemType === 'video' || (i.title && i.type !== 'channel'));
  const about = items.find((i) => i.type === 'channel') || videoItems[0]?.aboutChannelInfo || {};

  const channel: CanalInfo = {
    title: about.channelName || about.title || 'Canal',
    description: about.channelDescription || about.description || '',
    avatarUrl: about.channelAvatarUrl || about.avatar || '',
    subscribers: about.numberOfSubscribers ?? about.subscribers ?? 0,
    channelTotalViews: about.channelTotalViews ?? about.totalViews ?? 0,
  };
  const videos: Video[] = videoItems.map((v) => ({
    title: v.title || v.videoTitle || 'Sem título',
    viewCount: v.viewCount ?? v.views ?? 0,
    duration: v.duration || v.videoDuration || '-',
    date: v.date || v.uploadDate || v.publishedAt || '-',
  }));

  return { url, channel, videos };
}

// ---------------------------------------------------------------------
// Assistente (Dify)
// ---------------------------------------------------------------------
interface PerguntaIa {
  pergunta: string;
  usuarioId: number;
  link?: string | null;
  dadosCanal?: string;
  conversationId?: string | null;
}

// O app do Dify aceita no máximo 60 caracteres na variável "link" (configurado lá no Dify).
// Links maiores (ex.: /c/NomeComprido, ou @ com acento colado do navegador, que vira %C3%A3)
// faziam o Dify recusar a pergunta. O link é só referência: os dados vão em "dados_canal".
const LINK_MAX_DIFY = 60;
function linkParaDify(link: string): string {
  let texto = link;
  try {
    texto = decodeURIComponent(link);
  } catch {
    /* link com % solto: usa como veio */
  }
  return texto.slice(0, LINK_MAX_DIFY);
}

async function postarDify(payload: Record<string, unknown>) {
  return http('POST', DIFY_URL, {
    headers: { Authorization: `Bearer ${DIFY_API_KEY}` },
    body: payload,
    timeoutMs: 90000,
  });
}

export async function perguntarIa({ pergunta, usuarioId, link, dadosCanal, conversationId }: PerguntaIa) {
  if (!pergunta.trim() || pergunta.length > MAX_PERGUNTA) {
    throw new ErroApi(`Informe uma pergunta de até ${MAX_PERGUNTA} caracteres.`, 400);
  }
  if (!DIFY_API_KEY) {
    throw new ErroApi('O app foi gerado sem a chave do Dify (EXPO_PUBLIC_DIFY_API_KEY no mobile/.env).', 500, 'SEM_CHAVE');
  }

  const payload: Record<string, unknown> = {
    // com canal: a IA responde com os dados dele; sem canal: conversa livre
    inputs: link ? { link: linkParaDify(link), dados_canal: dadosCanal || 'Nenhum dado encontrado no banco.' } : {},
    query: pergunta,
    response_mode: 'blocking',
    user: `vidwise-${usuarioId}`,
  };
  if (conversationId) payload.conversation_id = conversationId;

  let r;
  try {
    r = await postarDify(payload);
    // Conversa apagada/expirada no Dify: começa uma nova em vez de falhar
    if (r.status === 404 && payload.conversation_id) {
      delete payload.conversation_id;
      r = await postarDify(payload);
    }
  } catch (err) {
    if (err instanceof ErroApi && err.codigo === 'TIMEOUT') {
      throw new ErroApi('A IA demorou demais para responder. Tente novamente.', 504, 'DIFY_DEMOROU');
    }
    throw err;
  }
  if (r.status < 200 || r.status >= 300) {
    throw new ErroApi('Não foi possível obter a resposta da IA agora. Tente novamente em instantes.', 502, 'DIFY_FALHA');
  }
  return { texto: String(r.json?.answer || ''), conversationId: (r.json?.conversation_id as string) || null };
}
