import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { formatarNumero, novoId } from '@/lib/formatacao';
import { carregarAnalise, obterConversa } from '@/lib/db';
import { lerEstadoPainel, salvarEstadoPainel } from '@/lib/storage';
import { useAuth } from '@/context/AuthContext';
import type { CanalInfo, MensagemChat, Video } from '@/lib/tipos';

// Estado do painel (equivale às variáveis canalAtual / conversaAtualId do frontend/js/app.js).
// Fica num contexto para sobreviver à troca de telas (ex.: ir ao histórico e voltar).

export interface CanalExibido {
  titulo: string;
  descricao: string;
  avatarUrl: string;
  stats: string[];
  vazio?: boolean; // ainda nenhum canal analisado
}

export interface Cartao {
  titulo: string;
  valor: string;
  variacao: string;
}

export interface VideoExibido {
  titulo: string;
  stats: string[];
}

interface PainelValor {
  canalAtual: { url: string; titulo: string } | null;
  canal: CanalExibido;
  cartoes: Cartao[];
  videos: VideoExibido[];
  tituloVideos: string;
  subtituloVideos: string;
  mensagens: MensagemChat[];
  setMensagens: React.Dispatch<React.SetStateAction<MensagemChat[]>>;
  conversaAtualId: number | null;
  setConversaAtualId: (id: number | null) => void;
  aplicarAnalise: (url: string, channel: CanalInfo, videos: Video[]) => void;
  limpar: () => void;
}

const PainelContext = createContext<PainelValor | null>(null);

// Antes de analisar um canal: estado vazio (antes era o canal fictício "TechCreator BR")
const CANAL_VAZIO: CanalExibido = {
  titulo: 'Nenhum canal analisado',
  descricao: 'Cole o link de um canal do YouTube acima e toque em Analisar.',
  avatarUrl: '',
  stats: ['— inscritos', '— visualizações', '— vídeos analisados'],
  vazio: true,
};
const CARTOES_VAZIOS: Cartao[] = ['Inscritos', 'Visualizações totais', 'Vídeos analisados', 'Média de views por vídeo'].map(
  (titulo) => ({ titulo, valor: '—', variacao: '' })
);
const SUBTITULO_VIDEOS = 'Top 4 vídeos por visualizações entre os analisados';

export function PainelProvider({ children }: { children: React.ReactNode }) {
  const [canalAtual, setCanalAtual] = useState<PainelValor['canalAtual']>(null);
  const [canal, setCanal] = useState<CanalExibido>(CANAL_VAZIO);
  const [cartoes, setCartoes] = useState<Cartao[]>(CARTOES_VAZIOS);
  const [videos, setVideos] = useState<VideoExibido[]>([]);
  const [tituloVideos] = useState('Vídeos com Melhor Performance');
  const [subtituloVideos, setSubtituloVideos] = useState(SUBTITULO_VIDEOS);
  const [mensagens, setMensagens] = useState<MensagemChat[]>([]);
  const [conversaAtualId, setConversaAtualId] = useState<number | null>(null);

  // Mesmo comportamento de updateChannelData() + renderizarTopVideos() do site
  const aplicarAnalise = useCallback((url: string, channel: CanalInfo, lista: Video[]) => {
    setCanalAtual({ url, titulo: channel.title });
    setConversaAtualId(null);

    setCanal({
      titulo: channel.title,
      descricao: channel.description || 'Sem descrição',
      avatarUrl: channel.avatarUrl || '',
      stats: [
        formatarNumero(channel.subscribers) + ' inscritos',
        formatarNumero(channel.channelTotalViews) + ' visualizações',
        lista.length + ' vídeos analisados',
      ],
    });

    const totalViews = lista.reduce((soma, v) => soma + (Number(v.viewCount) || 0), 0);
    const media = lista.length ? Math.round(totalViews / lista.length) : 0;
    setCartoes([
      { titulo: 'Inscritos', valor: formatarNumero(channel.subscribers), variacao: '' },
      { titulo: 'Visualizações totais', valor: formatarNumero(channel.channelTotalViews), variacao: '' },
      { titulo: 'Vídeos analisados', valor: String(lista.length), variacao: '' },
      { titulo: 'Média de views por vídeo', valor: formatarNumero(media), variacao: '' },
    ]);

    const top = [...lista].sort((a, b) => (Number(b.viewCount) || 0) - (Number(a.viewCount) || 0)).slice(0, 4);
    setVideos(top.map((v) => ({ titulo: v.title, stats: ['Views: ' + formatarNumero(v.viewCount), 'Duração: ' + v.duration] })));
    setSubtituloVideos(SUBTITULO_VIDEOS);

    setMensagens((m) => [
      ...m,
      { id: novoId(), tipo: 'aviso', texto: 'Canal analisado: ' + channel.title + '. As próximas respostas usam os dados dele.' },
    ]);
  }, []);

  const limpar = useCallback(() => {
    setCanalAtual(null);
    setCanal(CANAL_VAZIO);
    setCartoes(CARTOES_VAZIOS);
    setVideos([]);
    setSubtituloVideos(SUBTITULO_VIDEOS);
    setMensagens([]);
    setConversaAtualId(null);
  }, []);

  // Ao abrir o app: volta o canal e a conversa que estavam na tela (lidos do banco do
  // aparelho; não chama o Apify nem o Dify). Antes, fechar o app apagava o painel.
  const { usuario } = useAuth();
  const usuarioId = usuario?.id ?? null;
  const restaurado = useRef(false);
  useEffect(() => {
    if (!usuarioId) return;
    let cancelado = false;
    (async () => {
      try {
        const estado = await lerEstadoPainel(usuarioId);
        if (cancelado || !estado) return;
        if (estado.url) {
          const analise = await carregarAnalise(estado.url);
          if (cancelado) return;
          if (analise) aplicarAnalise(estado.url, analise.channel, analise.videos);
        }
        if (estado.conversaId) {
          const conv = await obterConversa(estado.conversaId, usuarioId);
          if (cancelado || !conv) return;
          setConversaAtualId(conv.conversa.id);
          setMensagens((m) => [
            ...m,
            ...conv.mensagens.flatMap((x): MensagemChat[] => [
              { id: novoId(), tipo: 'user', texto: x.pergunta },
              { id: novoId(), tipo: 'bot', texto: x.resposta },
            ]),
          ]);
        }
      } catch {
        /* sem estado salvo: o painel começa vazio */
      } finally {
        if (!cancelado) restaurado.current = true;
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuarioId, aplicarAnalise]);

  // Guarda o que está na tela sempre que muda (só depois de restaurar, para não apagar o salvo)
  const urlAtual = canalAtual?.url ?? null;
  useEffect(() => {
    if (!usuarioId || !restaurado.current) return;
    salvarEstadoPainel(usuarioId, { url: urlAtual, conversaId: conversaAtualId });
  }, [usuarioId, urlAtual, conversaAtualId]);

  const valor = useMemo<PainelValor>(
    () => ({
      canalAtual,
      canal,
      cartoes,
      videos,
      tituloVideos,
      subtituloVideos,
      mensagens,
      setMensagens,
      conversaAtualId,
      setConversaAtualId,
      aplicarAnalise,
      limpar,
    }),
    [canalAtual, canal, cartoes, videos, tituloVideos, subtituloVideos, mensagens, conversaAtualId, aplicarAnalise, limpar]
  );

  return <PainelContext.Provider value={valor}>{children}</PainelContext.Provider>;
}

export function usePainel(): PainelValor {
  const ctx = useContext(PainelContext);
  if (!ctx) throw new Error('usePainel precisa estar dentro de <PainelProvider>');
  return ctx;
}
