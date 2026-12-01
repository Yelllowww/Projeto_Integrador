import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Guarda qual usuário está logado neste aparelho (só o id; os dados ficam no SQLite).
// SecureStore = Keychain (iOS) / Keystore (Android). No navegador, cai no localStorage.
const CHAVE_SESSAO = 'vidwise.usuarioId';

export async function lerSessao(): Promise<number | null> {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(CHAVE_SESSAO) : await SecureStore.getItemAsync(CHAVE_SESSAO);
    const id = Number(v);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export async function salvarSessao(usuarioId: number): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(CHAVE_SESSAO, String(usuarioId));
    } catch {
      /* sem armazenamento: o login dura só esta aba */
    }
    return;
  }
  await SecureStore.setItemAsync(CHAVE_SESSAO, String(usuarioId));
}

// Painel aberto (canal analisado e conversa em andamento), por usuário, para o app
// voltar igual depois de ser fechado. Só guarda o link e o id; os dados vêm do SQLite.
export interface EstadoPainel {
  url: string | null;
  conversaId: number | null;
}

const chavePainel = (usuarioId: number) => `vidwise.painel.${usuarioId}`;

export async function lerEstadoPainel(usuarioId: number): Promise<EstadoPainel | null> {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(chavePainel(usuarioId)) : await SecureStore.getItemAsync(chavePainel(usuarioId));
    if (!v) return null;
    const e = JSON.parse(v);
    return {
      url: typeof e.url === 'string' ? e.url : null,
      conversaId: Number.isInteger(e.conversaId) && e.conversaId > 0 ? e.conversaId : null,
    };
  } catch {
    return null;
  }
}

export async function salvarEstadoPainel(usuarioId: number, estado: EstadoPainel): Promise<void> {
  try {
    const v = JSON.stringify(estado);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(chavePainel(usuarioId), v);
    else await SecureStore.setItemAsync(chavePainel(usuarioId), v);
  } catch {
    /* sem armazenamento: o painel só não volta depois de fechar o app */
  }
}

export async function apagarSessao(): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(CHAVE_SESSAO);
    else await SecureStore.deleteItemAsync(CHAVE_SESSAO);
  } catch {
    /* nada a fazer */
  }
}
