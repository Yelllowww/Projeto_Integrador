import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { formatarNumero, novoId } from '@/lib/formatacao';
import { canalExemplo, cartoesExemplo, videosExemplo } from '@/lib/dadosExemplo';
import type { CanalInfo, MensagemChat, Video } from '@/lib/tipos';

// Estado do painel (equivale às variáveis canalAtual / conversaAtualId do frontend/js/app.js).
// Fica num contexto para sobreviver à troca de telas (ex.: ir ao histórico e voltar).

export interface CanalExibido {
  titulo: string;
  descricao: string;
  avatarUrl: string;
  stats: string[];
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

export function PainelProvider({ children }: { children: React.ReactNode }) {
  const [canalAtual, setCanalAtual] = useState<PainelValor['canalAtual']>(null);
  const [canal, setCanal] = useState<CanalExibido>(canalExemplo);
  const [cartoes, setCartoes] = useState<Cartao[]>(cartoesExemplo);
  const [videos, setVideos] = useState<VideoExibido[]>(videosExemplo);
  const [tituloVideos] = useState('Vídeos com Melhor Performance');
  const [subtituloVideos, setSubtituloVideos] = useState('Top 4 vídeos por visualizações nos últimos 30 dias');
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
    setSubtituloVideos('Top 4 vídeos por visualizações entre os analisados');

    setMensagens((m) => [
      ...m,
      { id: novoId(), tipo: 'aviso', texto: 'Canal analisado: ' + channel.title + '. As próximas respostas usam os dados dele.' },
    ]);
  }, []);

  const limpar = useCallback(() => {
    setCanalAtual(null);
    setCanal(canalExemplo);
    setCartoes(cartoesExemplo);
    setVideos(videosExemplo);
    setSubtituloVideos('Top 4 vídeos por visualizações nos últimos 30 dias');
    setMensagens([]);
    setConversaAtualId(null);
  }, []);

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
