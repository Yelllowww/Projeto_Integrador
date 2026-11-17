// Tipos compartilhados do app

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  foto: string | null;
}

// Formato devolvido pelo robô do Apify (já normalizado em servicos.ts)
export interface CanalInfo {
  title: string;
  description: string;
  avatarUrl: string;
  subscribers: number;
  channelTotalViews: number;
}

export interface Video {
  title: string;
  viewCount: number;
  duration: string;
  date: string;
}

export interface ConversaResumo {
  id: number;
  titulo: string;
  criacao: string;
  link_canal: string | null;
  total_mensagens: number;
}

export type TipoMensagemChat = 'user' | 'bot' | 'erro' | 'aviso';

export interface MensagemChat {
  id: string;
  tipo: TipoMensagemChat;
  texto: string;
}
